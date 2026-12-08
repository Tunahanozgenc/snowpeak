import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQrCells, generateQrMatrix, renderQrSvg } from '../../src/lib/qr.ts';

function assertFinderPatterns(matrix: boolean[][]): void {
  const n = matrix.length;
  const origins: Array<[number, number]> = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ];

  for (const [ox, oy] of origins) {
    for (let dy = 0; dy < 7; dy++) {
      for (let dx = 0; dx < 7; dx++) {
        const isBorder = dx === 0 || dx === 6 || dy === 0 || dy === 6;
        const isCenter = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
        const expected = isBorder || isCenter;
        assert.equal(
          matrix[oy + dy]?.[ox + dx],
          expected,
          `Finder mismatch at (${ox + dx}, ${oy + dy}) for size ${n}`
        );
      }
    }
  }

  // Dark module at (8, n - 8)
  assert.equal(matrix[n - 8]?.[8], true, 'QR dark module must be true');
}

test('generateQrMatrix: encodes short reservation codes and longer ?ref= URLs deterministically', () => {
  const shortCode = 'SP-A1B2C3';
  const shortMatrix1 = generateQrMatrix(shortCode);
  const shortMatrix2 = generateQrMatrix(shortCode);

  // 9 bytes -> Version 1 (21x21)
  assert.equal(shortMatrix1.length, 21);
  assert.ok(shortMatrix1.every((row) => row.length === 21));
  assert.deepEqual(shortMatrix1, shortMatrix2, 'QR generation must be deterministic');
  assertFinderPatterns(shortMatrix1);

  const darkCountShort = shortMatrix1.flat().filter(Boolean).length;
  assert.ok(darkCountShort > 50 && darkCountShort < 21 * 21);

  const refUrl = 'https://snowpeak.example.com/tr/?ref=sway_hotel';
  const urlMatrix1 = generateQrMatrix(refUrl);
  const urlMatrix2 = generateQrMatrix(refUrl);

  // 47 bytes -> Version 3 (29x29)
  assert.equal(urlMatrix1.length, 29);
  assert.ok(urlMatrix1.every((row) => row.length === 29));
  assert.deepEqual(urlMatrix1, urlMatrix2);
  assertFinderPatterns(urlMatrix1);
  assert.notDeepEqual(shortMatrix1, urlMatrix1);
});

test('generateQrMatrix: rejects payloads exceeding Version 6 L capacity (>134 bytes)', () => {
  const tooLong = 'https://snowpeak.example.com/tr/?ref=' + 'a'.repeat(120);
  assert.throws(() => generateQrMatrix(tooLong), RangeError);
});

test('buildQrCells: applies quiet zone and includes non-empty dark module coordinates', () => {
  const refUrl = 'https://snowpeak.example.com/tr/?ref=sway_hotel';
  const cells = buildQrCells(refUrl);
  const matrix = generateQrMatrix(refUrl);
  const quiet = 4;

  assert.equal(cells.size, matrix.length + quiet * 2);
  assert.ok(cells.rects.length > 0);

  // No dark modules may appear inside the 4-module quiet zone
  for (const rect of cells.rects) {
    assert.ok(rect.x >= quiet && rect.x < cells.size - quiet, `x=${rect.x} leaked into quiet zone`);
    assert.ok(rect.y >= quiet && rect.y < cells.size - quiet, `y=${rect.y} leaked into quiet zone`);
  }

  // Deterministic output
  assert.deepEqual(cells, buildQrCells(refUrl));
});

test('renderQrSvg: produces valid deterministic SVG with background <rect>, dark modules, and XML escaping', () => {
  const shortCode = 'SP-A1B2C3';
  const svg1 = renderQrSvg(shortCode, { size: 180, fg: '#06080D', bg: '#F4F6FA' });
  const svg2 = renderQrSvg(shortCode, { size: 180, fg: '#06080D', bg: '#F4F6FA' });

  assert.equal(svg1, svg2);
  assert.ok(svg1.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg1.endsWith('</svg>'));
  assert.ok(svg1.includes('viewBox="0 0 29 29"')); // 21 + 4*2 = 29
  assert.ok(svg1.includes('width="180" height="180"'));
  assert.ok(svg1.includes('<rect width="29" height="29" fill="#F4F6FA"/>'));
  assert.ok(svg1.includes('<path d="M'));

  const refUrl = 'https://snowpeak.example.com/tr/?ref=sway_hotel';
  const urlSvg = renderQrSvg(refUrl);
  assert.ok(urlSvg.includes('viewBox="0 0 37 37"')); // 29 + 4*2 = 37
  assert.ok(urlSvg.includes('<rect width="37" height="37"'));
  assert.ok(urlSvg.includes('<path d="M'));

  // XML attribute escaping against XSS / quote breakouts
  const unsafeSvg = renderQrSvg(shortCode, {
    ariaLabel: 'QR "Pass" <script>alert(1)</script> & test',
    fg: '#000" onclick="alert(1)',
    bg: '#fff"><script>',
  });
  assert.equal(unsafeSvg.includes('<script>'), false);
  assert.equal(unsafeSvg.includes('onclick="alert(1)"'), false);
  assert.ok(unsafeSvg.includes('&quot;Pass&quot; &lt;script&gt;alert(1)&lt;/script&gt; &amp; test'));
  assert.ok(unsafeSvg.includes('&quot; onclick=&quot;alert(1)'));
  assert.ok(unsafeSvg.includes('&quot;&gt;&lt;script&gt;'));
});
