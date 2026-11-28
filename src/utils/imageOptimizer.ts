import type { EncodedImagePayload } from '../../shared/types.ts';

export interface ProcessedClientImage {
  id: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64Data: string;
  previewDataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function processUploadedFile(file: File): Promise<ProcessedClientImage> {
  const rawType = (file.type || '').toLowerCase();
  if (!ALLOWED_TYPES.has(rawType)) {
    throw new Error(
      `Unsupported image format "${file.name}". Please upload a JPG, JPEG, PNG, or WEBP image.`,
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File "${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    );
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  return optimizeDataUrlImage(rawDataUrl, file.name, file.size);
}

export async function processImageFromUrl(
  imageUrl: string,
  displayName: string,
): Promise<ProcessedClientImage> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Could not load sample image "${displayName}".`);
  }
  const blob = await response.blob();
  const rawDataUrl = await readFileAsDataUrl(blob);
  return optimizeDataUrlImage(rawDataUrl, displayName, blob.size);
}

function readFileAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
    img.src = src;
  });
}

async function optimizeDataUrlImage(
  sourceDataUrl: string,
  name: string,
  originalBytes: number,
): Promise<ProcessedClientImage> {
  const img = await loadImageElement(sourceDataUrl);
  const maxDimension = 1440;
  let targetW = img.naturalWidth || img.width || 800;
  let targetH = img.naturalHeight || img.height || 600;

  if (targetW > maxDimension || targetH > maxDimension) {
    const ratio = Math.min(maxDimension / targetW, maxDimension / targetH);
    targetW = Math.round(targetW * ratio);
    targetH = Math.round(targetH * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outputMime: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg';
  const optimizedDataUrl = canvas.toDataURL(outputMime, 0.9);
  const base64Data = optimizedDataUrl.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '');

  // Generate compact thumbnail for recent analysis history
  const thumbCanvas = document.createElement('canvas');
  const thumbRatio = Math.min(180 / targetW, 180 / targetH, 1);
  thumbCanvas.width = Math.max(1, Math.round(targetW * thumbRatio));
  thumbCanvas.height = Math.max(1, Math.round(targetH * thumbRatio));
  const thumbCtx = thumbCanvas.getContext('2d');
  if (thumbCtx) {
    thumbCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
  }
  const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    mimeType: outputMime,
    base64Data,
    previewDataUrl: optimizedDataUrl,
    thumbnailDataUrl,
    width: targetW,
    height: targetH,
    sizeBytes: originalBytes || Math.round((base64Data.length * 3) / 4),
  };
}

export function toEncodedPayload(img: ProcessedClientImage): EncodedImagePayload {
  return {
    mimeType: img.mimeType,
    data: img.base64Data,
    name: img.name,
  };
}
