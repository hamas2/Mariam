import type { Request, Response, NextFunction } from 'express';
import type { EncodedImagePayload, SupportedLanguage, AnalysisFocusMode } from '../../shared/types.ts';

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
] as const);

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per image
export const MAX_IMAGES_PER_REQUEST = 4;

export class ValidationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = statusCode;
  }
}

/**
 * Verifies the actual magic bytes of an image buffer to prevent spoofed MIME types
 * or malformed binary payloads.
 */
export function detectImageMimeFromBuffer(
  buffer: Buffer,
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/**
 * Parses and strictly validates an incoming image payload (raw base64 or data URL).
 */
export function validateEncodedImage(
  raw: unknown,
  index = 0,
): EncodedImagePayload {
  if (!raw || typeof raw !== 'object') {
    throw new ValidationError(`Image #${index + 1} payload is missing or invalid.`);
  }

  const candidate = raw as { mimeType?: unknown; data?: unknown; name?: unknown };
  if (typeof candidate.data !== 'string' || candidate.data.trim().length === 0) {
    throw new ValidationError(`Image #${index + 1} does not contain valid image data.`);
  }

  let base64Str = candidate.data.trim();
  let declaredMime =
    typeof candidate.mimeType === 'string' ? candidate.mimeType.toLowerCase().trim() : '';

  const dataUrlMatch = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(base64Str);
  if (dataUrlMatch) {
    declaredMime = dataUrlMatch[1].toLowerCase();
    base64Str = dataUrlMatch[2];
  }

  // Normalize image/jpg -> image/jpeg
  if (declaredMime === 'image/jpg') {
    declaredMime = 'image/jpeg';
  }

  // Reject whitespace/non-base64 characters cheaply before decoding
  const cleanBase64 = base64Str.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64)) {
    throw new ValidationError(`Image #${index + 1} is not validly base64-encoded.`);
  }

  // Estimate decoded byte size before Buffer allocation
  const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
  if (estimatedBytes > MAX_IMAGE_BYTES) {
    throw new ValidationError(
      `Image #${index + 1} exceeds the maximum allowed size of 10 MB.`,
      413,
    );
  }

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new ValidationError(
      `Image #${index + 1} size is invalid or exceeds 10 MB.`,
      buffer.length > MAX_IMAGE_BYTES ? 413 : 400,
    );
  }

  const detectedMime = detectImageMimeFromBuffer(buffer);
  if (!detectedMime) {
    throw new ValidationError(
      `Image #${index + 1} is not a supported or valid JPEG, PNG, or WEBP file.`,
    );
  }

  if (declaredMime && !ALLOWED_MIME_TYPES.has(declaredMime as 'image/jpeg' | 'image/png' | 'image/webp')) {
    throw new ValidationError(
      `Unsupported image format "${declaredMime}". Supported formats: JPEG, PNG, WEBP.`,
    );
  }

  return {
    mimeType: detectedMime,
    data: cleanBase64,
    name: typeof candidate.name === 'string' ? candidate.name.slice(0, 120) : undefined,
  };
}

export function validateBufferImage(
  buffer: Buffer,
  originalName?: string,
  index = 0,
): EncodedImagePayload {
  if (!buffer || buffer.length === 0) {
    throw new ValidationError(`Uploaded file #${index + 1} is empty.`);
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ValidationError(
      `Uploaded file #${index + 1} exceeds the 10 MB size limit.`,
      413,
    );
  }
  const detectedMime = detectImageMimeFromBuffer(buffer);
  if (!detectedMime) {
    throw new ValidationError(
      `Uploaded file #${index + 1} is not a valid JPEG, PNG, or WEBP image.`,
    );
  }
  return {
    mimeType: detectedMime,
    data: buffer.toString('base64'),
    name: originalName ? originalName.slice(0, 120) : undefined,
  };
}

export function normalizeLanguage(value: unknown): SupportedLanguage {
  return value === 'en' ? 'en' : 'ar';
}

export function normalizeFocusMode(value: unknown): AnalysisFocusMode {
  if (
    value === 'ocr' ||
    value === 'detailed_description' ||
    value === 'complex_scene' ||
    value === 'comprehensive'
  ) {
    return value;
  }
  return 'comprehensive';
}

/**
 * Lightweight in-memory sliding-window rate limiter per client IP.
 */
export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const hits = new Map<string, number[]>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
    const now = Date.now();
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.socket.remoteAddress ||
      'unknown';

    const recent = (hits.get(clientIp) ?? []).filter((ts) => now - ts < options.windowMs);
    if (recent.length >= options.maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before analyzing another image.',
        code: 'RATE_LIMIT_EXCEEDED',
      });
      return;
    }

    recent.push(now);
    hits.set(clientIp, recent);

    // Periodic cleanup of stale IP entries
    if (hits.size > 2000) {
      for (const [key, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => now - ts >= options.windowMs)) {
          hits.delete(key);
        }
      }
    }

    next();
  };
}
