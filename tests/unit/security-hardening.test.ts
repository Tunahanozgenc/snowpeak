import test from 'node:test';
import assert from 'node:assert/strict';
import { validateImageBuffer } from '../../src/lib/uploadValidation.ts';

test('uploadValidation: accepts valid JPEG, PNG, and WebP magic bytes within 3MB', () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  assert.deepEqual(validateImageBuffer('image/jpeg', jpg), { ok: true, ext: 'jpg' });

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.deepEqual(validateImageBuffer('image/png', png), { ok: true, ext: 'png' });

  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  assert.deepEqual(validateImageBuffer('image/webp', webp), { ok: true, ext: 'webp' });
});

test('uploadValidation: rejects spoofed MIME types, SVG/HTML payloads, and oversized buffers', () => {
  const htmlBytes = new TextEncoder().encode('<script>alert(1)</script>');
  assert.equal(validateImageBuffer('image/jpeg', htmlBytes).ok, false);
  assert.equal(validateImageBuffer('image/svg+xml', htmlBytes).ok, false);

  const huge = new Uint8Array(3 * 1024 * 1024 + 10);
  huge[0] = 0xff;
  huge[1] = 0xd8;
  huge[2] = 0xff;
  assert.equal(validateImageBuffer('image/jpeg', huge).error, 'file_too_large');
});
