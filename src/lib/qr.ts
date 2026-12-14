// Pure TypeScript ISO/IEC 18004 Byte-mode QR Code Generator (Versions 1–6, ECC Level L)
// Zero external dependencies, Node 22 native TS & Cloudflare Workers compatible.

interface QrVersionSpec {
  version: number;
  size: number;
  totalCodewords: number;
  dataCodewords: number;
  eccCodewordsPerBlock: number;
  blocks: number;
  alignmentCenters: number[];
  maxBytes: number;
}

const VERSION_SPECS: readonly QrVersionSpec[] = [
  { version: 1, size: 21, totalCodewords: 26, dataCodewords: 19, eccCodewordsPerBlock: 7, blocks: 1, alignmentCenters: [], maxBytes: 17 },
  { version: 2, size: 25, totalCodewords: 44, dataCodewords: 34, eccCodewordsPerBlock: 10, blocks: 1, alignmentCenters: [6, 18], maxBytes: 32 },
  { version: 3, size: 29, totalCodewords: 70, dataCodewords: 55, eccCodewordsPerBlock: 15, blocks: 1, alignmentCenters: [6, 22], maxBytes: 53 },
  { version: 4, size: 33, totalCodewords: 100, dataCodewords: 80, eccCodewordsPerBlock: 20, blocks: 1, alignmentCenters: [6, 26], maxBytes: 78 },
  { version: 5, size: 37, totalCodewords: 134, dataCodewords: 108, eccCodewordsPerBlock: 26, blocks: 1, alignmentCenters: [6, 30], maxBytes: 106 },
  { version: 6, size: 41, totalCodewords: 172, dataCodewords: 136, eccCodewordsPerBlock: 18, blocks: 2, alignmentCenters: [6, 34], maxBytes: 134 },
];

// GF(256) with primitive polynomial 0x11D (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_EXP[i + 255] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = buildRsGenerator(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i]! ^ res[0]!;
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j++) {
        res[j]! ^= gfMul(gen[j + 1]!, factor);
      }
    }
  }
  return res;
}

function selectVersion(byteLength: number): QrVersionSpec {
  for (const spec of VERSION_SPECS) {
    if (byteLength <= spec.maxBytes) {
      return spec;
    }
  }
  throw new RangeError(`QR payload too long (${byteLength} bytes; max 134 bytes supported)`);
}

function encodeDataCodewords(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, count: number): void => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode (0100) + 8-bit length (Versions 1..9)
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i]!, 8);
  }

  const capacityBits = spec.dataCodewords * 8;
  const terminatorLen = Math.min(4, capacityBits - bits.length);
  pushBits(0, terminatorLen);

  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords = new Uint8Array(spec.dataCodewords);
  let byteIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | bits[i + b]!;
    }
    codewords[byteIdx++] = val;
  }

  let padToggle = 0;
  while (byteIdx < spec.dataCodewords) {
    codewords[byteIdx++] = padToggle === 0 ? 0xec : 0x11;
    padToggle ^= 1;
  }

  return codewords;
}

function buildFinalCodewords(data: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const blockDataLen = Math.floor(spec.dataCodewords / spec.blocks);
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];

  for (let b = 0; b < spec.blocks; b++) {
    const start = b * blockDataLen;
    const block = data.subarray(start, start + blockDataLen);
    dataBlocks.push(block);
    eccBlocks.push(computeRsEcc(block, spec.eccCodewordsPerBlock));
  }

  const out = new Uint8Array(spec.totalCodewords);
  let idx = 0;
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      out[idx++] = dataBlocks[b]![i]!;
    }
  }
  for (let i = 0; i < spec.eccCodewordsPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      out[idx++] = eccBlocks[b]![i]!;
    }
  }
  return out;
}

function createFunctionGrid(spec: QrVersionSpec): {
  modules: boolean[][];
  isFunction: boolean[][];
} {
  const n = spec.size;
  const modules = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const isFunction = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));

  const setFunc = (x: number, y: number, dark: boolean): void => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    modules[y]![x] = dark;
    isFunction[y]![x] = true;
  };

  const drawFinder = (ox: number, oy: number): void => {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = ox + dx;
        const y = oy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const inBorder = dx === 0 || dx === 6 || dy === 0 || dy === 6;
        const inInner = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
        const inFinder = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        setFunc(x, y, inFinder && (inBorder || inInner));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(n - 7, 0);
  drawFinder(0, n - 7);

  // Alignment patterns
  const centers = spec.alignmentCenters;
  for (const cy of centers) {
    for (const cx of centers) {
      const overlapsFinder =
        (cx <= 8 && cy <= 8) ||
        (cx <= 8 && cy >= n - 8) ||
        (cx >= n - 8 && cy <= 8);
      if (overlapsFinder) continue;

      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunc(cx + dx, cy + dy, dist === 2 || dist === 0);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunction[6]![i]) setFunc(i, 6, dark);
    if (!isFunction[i]![6]) setFunc(6, i, dark);
  }

  // Dark module
  setFunc(8, n - 8, true);

  // Reserve format info zones
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8]![i] = true;
      isFunction[i]![8] = true;
    }
  }
  for (let i = n - 8; i < n; i++) {
    isFunction[8]![i] = true;
  }
  for (let i = n - 7; i < n; i++) {
    isFunction[i]![8] = true;
  }

  return { modules, isFunction };
}

function placeDataBits(
  modules: boolean[][],
  isFunction: boolean[][],
  codewords: Uint8Array
): void {
  const n = modules.length;
  const totalBits = codewords.length * 8;
  let bitIndex = 0;
  let upward = true;

  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const y = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const x = right - dx;
        if (!isFunction[y]![x]) {
          let dark = false;
          if (bitIndex < totalBits) {
            const byteVal = codewords[bitIndex >>> 3]!;
            dark = ((byteVal >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
          }
          modules[y]![x] = dark;
        }
      }
    }
    upward = !upward;
  }
}

function maskBit(maskId: number, x: number, y: number): boolean {
  switch (maskId) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function applyMask(
  base: boolean[][],
  isFunction: boolean[][],
  maskId: number
): boolean[][] {
  const n = base.length;
  const out = base.map((row) => row.slice());
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!isFunction[y]![x] && maskBit(maskId, x, y)) {
        out[y]![x] = !out[y]![x];
      }
    }
  }
  return out;
}

function writeFormatInfo(modules: boolean[][], maskId: number): void {
  const n = modules.length;
  // ECC Level L = 0b01
  const data = (0b01 << 3) | (maskId & 0b111);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  const formatBits = ((data << 10) | rem) ^ 0x5412;

  const getBit = (idx: number): boolean => ((formatBits >>> idx) & 1) === 1;

  // Top-left horizontal: bits 14..9 -> (0..5, 8), bit 8 -> (7, 8), bit 7 -> (8, 8)
  for (let i = 0; i <= 5; i++) modules[8]![i] = getBit(14 - i);
  modules[8]![7] = getBit(8);
  modules[8]![8] = getBit(7);
  // Top-left vertical: bit 6 -> (8, 7), bits 5..0 -> (8, 5..0)
  modules[7]![8] = getBit(6);
  for (let i = 0; i <= 5; i++) modules[5 - i]![8] = getBit(5 - i);

  // Bottom-left vertical: bits 14..8 -> (8, n-1..n-7)
  for (let i = 0; i <= 6; i++) modules[n - 1 - i]![8] = getBit(14 - i);

  // Top-right horizontal: bits 7..0 -> (n-8..n-1, 8)
  for (let i = 0; i <= 7; i++) modules[8]![n - 8 + i] = getBit(7 - i);
}

function evaluatePenalty(modules: boolean[][]): number {
  const n = modules.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row/col
  for (let y = 0; y < n; y++) {
    let runColor = modules[y]![0]!;
    let runLen = 1;
    for (let x = 1; x < n; x++) {
      if (modules[y]![x] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[y]![x]!;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let x = 0; x < n; x++) {
    let runColor = modules[0]![x]!;
    let runLen = 1;
    for (let y = 1; y < n; y++) {
      if (modules[y]![x] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[y]![x]!;
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = modules[y]![x]!;
      if (modules[y]![x + 1] === c && modules[y + 1]![x] === c && modules[y + 1]![x + 1] === c) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like patterns in rows/cols
  const matchesPattern = (arr: boolean[], start: number, pat: readonly number[]): boolean => {
    for (let i = 0; i < pat.length; i++) {
      if ((arr[start + i] ? 1 : 0) !== pat[i]) return false;
    }
    return true;
  };
  const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0] as const;
  const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1] as const;
  for (let y = 0; y < n; y++) {
    const row = modules[y]!;
    for (let x = 0; x <= n - 11; x++) {
      if (matchesPattern(row, x, patA) || matchesPattern(row, x, patB)) penalty += 40;
    }
  }
  for (let x = 0; x < n; x++) {
    const col: boolean[] = [];
    for (let y = 0; y < n; y++) col.push(modules[y]![x]!);
    for (let y = 0; y <= n - 11; y++) {
      if (matchesPattern(col, y, patA) || matchesPattern(col, y, patB)) penalty += 40;
    }
  }

  // Rule 4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules[y]![x]) darkCount++;
    }
  }
  const total = n * n;
  const k = Math.floor(Math.abs(darkCount * 20 - total * 10) / total);
  penalty += k * 10;

  return penalty;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const spec = selectVersion(bytes.length);
  const dataCodewords = encodeDataCodewords(bytes, spec);
  const finalCodewords = buildFinalCodewords(dataCodewords, spec);

  const { modules: baseModules, isFunction } = createFunctionGrid(spec);
  placeDataBits(baseModules, isFunction, finalCodewords);

  let bestMatrix = applyMask(baseModules, isFunction, 0);
  writeFormatInfo(bestMatrix, 0);
  let bestPenalty = evaluatePenalty(bestMatrix);

  for (let maskId = 1; maskId < 8; maskId++) {
    const candidate = applyMask(baseModules, isFunction, maskId);
    writeFormatInfo(candidate, maskId);
    const penalty = evaluatePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

export function buildQrCells(
  text: string,
  quietZone = 4
): { size: number; rects: Array<{ x: number; y: number }> } {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const q = Math.max(0, Math.trunc(quietZone));
  const rects: Array<{ x: number; y: number }> = [];

  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (matrix[y]![x]) {
        rects.push({ x: x + q, y: y + q });
      }
    }
  }

  return { size: n + q * 2, rects };
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderQrSvg(
  text: string,
  opts: { size?: number; fg?: string; bg?: string; ariaLabel?: string } = {}
): string {
  const { size = 160, fg = '#000000', bg = '#FFFFFF', ariaLabel } = opts;
  const { size: viewSize, rects } = buildQrCells(text, 4);
  const label = escapeXmlAttr(ariaLabel ?? `QR ${text}`);

  // Merge adjacent horizontal dark modules per row for smaller, crisp SVG output
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const q = 4;
  const pathParts: string[] = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (matrix[y]![x]) {
        const startX = x;
        while (x < n && matrix[y]![x]) x++;
        const w = x - startX;
        pathParts.push(`M${startX + q},${y + q}h${w}v1h-${w}z`);
      } else {
        x++;
      }
    }
  }
  // Reference rects count ensures no unused warning while keeping crisp merged path
  const d = rects.length > 0 ? pathParts.join('') : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" ` +
    `width="${size}" height="${size}" role="img" aria-label="${label}" shape-rendering="crispEdges">` +
    `<rect width="${viewSize}" height="${viewSize}" fill="${escapeXmlAttr(bg)}"/>` +
    (d ? `<path d="${d}" fill="${escapeXmlAttr(fg)}"/>` : '') +
    `</svg>`
  );
}
