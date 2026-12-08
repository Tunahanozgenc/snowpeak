export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB

export interface ImageValidationResult {
  ok: boolean;
  ext?: 'jpg' | 'png' | 'webp';
  error?: 'invalid_mime' | 'file_too_large' | 'invalid_magic_bytes';
}

export function validateImageBuffer(
  mimeType: string,
  bytes: Uint8Array
): ImageValidationResult {
  const mime = mimeType.trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return { ok: false, error: 'invalid_mime' };
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'file_too_large' };
  }

  // JPEG: FF D8 FF
  if (mime === 'image/jpeg') {
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return { ok: true, ext: 'jpg' };
    }
    return { ok: false, error: 'invalid_magic_bytes' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (mime === 'image/png') {
    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return { ok: true, ext: 'png' };
    }
    return { ok: false, error: 'invalid_magic_bytes' };
  }

  // WebP: RIFF .... WEBP
  if (mime === 'image/webp') {
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return { ok: true, ext: 'webp' };
    }
    return { ok: false, error: 'invalid_magic_bytes' };
  }

  return { ok: false, error: 'invalid_mime' };
}
