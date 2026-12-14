import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { createAdminManifest } from '../../src/lib/pwa.ts';

const manifest = JSON.parse(
  readFileSync(new URL('../../public/manifest.webmanifest', import.meta.url), 'utf8')
) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
};

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function inspectPng(path: URL, expectedSize: number): void {
  const file = readFileSync(path);
  assert.deepEqual(file.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const compressed: Buffer[] = [];

  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.subarray(offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const data = file.subarray(dataStart, dataEnd);
    const expectedCrc = file.readUInt32BE(dataEnd);
    assert.equal(crc32(Buffer.concat([type, data])), expectedCrc, `invalid ${type.toString()} CRC`);

    if (type.toString() === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
    } else if (type.toString() === 'IDAT') {
      compressed.push(data);
    }
    offset = dataEnd + 4;
  }

  assert.equal(offset, file.length, 'PNG chunks must end at EOF');
  assert.equal(width, expectedSize);
  assert.equal(height, expectedSize);
  assert.equal(bitDepth, 8);
  assert.equal(colorType, 6, 'icon should use RGBA');
  const raw = inflateSync(Buffer.concat(compressed));
  assert.equal(raw.length, height * (width * 4 + 1), 'decoded RGBA rows must match dimensions');
  for (let row = 0; row < height; row++) {
    assert.ok((raw[row * (width * 4 + 1)] ?? 255) <= 4, 'PNG row filter must be valid');
  }
}

test('storefront manifest is installable and references real PNG icons', () => {
  assert.equal(manifest.short_name, 'SnowPeak');
  assert.equal(manifest.start_url, '/tr/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#06080D');
  assert.equal(manifest.background_color, '#06080D');

  const icons = new Map(manifest.icons.map((icon) => [icon.src, icon]));
  for (const [src, size] of [
    ['/icons/icon-192.png', 192],
    ['/icons/icon-512.png', 512],
    ['/icons/icon-maskable-512.png', 512],
    ['/icons/apple-touch-icon.png', 180],
  ] as const) {
    const icon = icons.get(src);
    if (src !== '/icons/apple-touch-icon.png') {
      assert.equal(icon?.type, 'image/png');
    }
    inspectPng(new URL(`../../public${src}`, import.meta.url), size);
  }
  assert.ok(icons.get('/icons/icon-maskable-512.png')?.purpose?.includes('maskable'));
});

test('admin manifest launches at the configured hidden admin path', () => {
  const adminManifest = createAdminManifest('/shop-owner-access');
  assert.equal(adminManifest.start_url, '/shop-owner-access/');
  assert.equal(adminManifest.scope, '/');
  assert.equal(adminManifest.short_name, 'SnowPeak Panel');
  assert.equal(adminManifest.display, 'standalone');
});

test('service worker keeps APIs and page navigations out of static caches and retains push handlers', () => {
  const source = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
  assert.match(source, /req\.method !== 'GET'/);
  assert.ok(source.includes("url.pathname.startsWith('/api')"));
  assert.match(source, /req\.mode === 'navigate'/);
  assert.match(source, /addEventListener\('push'/);
  assert.match(source, /addEventListener\('notificationclick'/);
});
