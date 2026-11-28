import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { getActiveVisionProvider } from './providers/index.ts';
import {
  createRateLimiter,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_REQUEST,
  normalizeFocusMode,
  normalizeLanguage,
  validateBufferImage,
  validateEncodedImage,
  ValidationError,
} from './utils/imageValidation.ts';
import type { EncodedImagePayload } from '../shared/types.ts';

export const app = express();

app.use(express.json({ limit: '25mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_IMAGES_PER_REQUEST,
  },
});

const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
});

function handleApiError(res: Response, error: unknown): void {
  if (error instanceof ValidationError) {
    res.status(error.statusCode).json({
      error: error.message,
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  const rawMsg = error instanceof Error ? error.message : 'Unexpected server error';
  const is503 = /503|UNAVAILABLE|high demand|overloaded/i.test(rawMsg);
  const statusMatch = is503
    ? 503
    : /429|RESOURCE_EXHAUSTED|quota/i.test(rawMsg)
      ? 429
      : /401|403|PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMsg)
        ? 403
        : 500;

  res.status(statusMatch).json({
    error:
      statusMatch === 403
        ? 'AI API key is missing or invalid. Please check your GEMINI_API_KEY or OPENAI_API_KEY environment variable.'
        : statusMatch === 429
          ? 'AI provider rate limit or quota reached. Please wait a moment and try again.'
          : statusMatch === 503
            ? 'The AI model is experiencing high demand right now. Please click Retry in a few seconds.'
            : rawMsg,
    code:
      statusMatch === 403
        ? 'API_KEY_ERROR'
        : statusMatch === 429
          ? 'QUOTA_EXCEEDED'
          : statusMatch === 503
            ? 'MODEL_BUSY'
            : 'PROVIDER_ERROR',
  });
}

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  const provider = getActiveVisionProvider();
  res.json({
    status: 'ok',
    provider: provider.name,
    model: provider.model,
  });
});

// 3-Class Iris Flower & Universal Flower Classification endpoint
app.post('/api/classify-flower', apiRateLimiter, async (req: Request, res: Response) => {
  try {
    const language = normalizeLanguage(req.body?.language);
    const image = validateEncodedImage(req.body?.image, 0);
    const provider = getActiveVisionProvider();
    const result = await provider.classifyFlower({ image, language });
    res.json(result);
  } catch (error) {
    handleApiError(res, error);
  }
});

// Universal Multimodal Image Recognition endpoint
app.post(
  '/api/analyze',
  apiRateLimiter,
  upload.array('images', MAX_IMAGES_PER_REQUEST),
  async (req: Request, res: Response) => {
    try {
      const language = normalizeLanguage(req.body?.language);
      const focusMode = normalizeFocusMode(req.body?.focusMode);
      const uploadedFiles = (req.files as Express.Multer.File[] | undefined) ?? [];

      const images: EncodedImagePayload[] = [];
      if (uploadedFiles.length > 0) {
        uploadedFiles.forEach((file, idx) => {
          images.push(validateBufferImage(file.buffer, file.originalname, idx));
        });
      } else if (Array.isArray(req.body?.images)) {
        if (req.body.images.length === 0 || req.body.images.length > MAX_IMAGES_PER_REQUEST) {
          throw new ValidationError(
            `Please provide between 1 and ${MAX_IMAGES_PER_REQUEST} images.`,
          );
        }
        req.body.images.forEach((rawImg: unknown, idx: number) => {
          images.push(validateEncodedImage(rawImg, idx));
        });
      } else if (req.body?.image) {
        images.push(validateEncodedImage(req.body.image, 0));
      } else {
        throw new ValidationError('No image was provided for analysis.');
      }

      const provider = getActiveVisionProvider();
      const analysis = await provider.analyzeImages({
        images,
        language,
        focusMode,
      });

      res.json(analysis);
    } catch (error) {
      handleApiError(res, error);
    }
  },
);

// Side-by-side Image Comparison endpoint
app.post('/api/compare', apiRateLimiter, async (req: Request, res: Response) => {
  try {
    const language = normalizeLanguage(req.body?.language);
    const imageA = validateEncodedImage(req.body?.imageA, 0);
    const imageB = validateEncodedImage(req.body?.imageB, 1);

    const provider = getActiveVisionProvider();
    const comparison = await provider.compareImages({
      imageA,
      imageB,
      language,
    });

    res.json(comparison);
  } catch (error) {
    handleApiError(res, error);
  }
});
