import type { EncodedImagePayload, SupportedLanguage } from '../../shared/types.ts';

export interface ClientImageItem extends EncodedImagePayload {
  id: string;
  previewUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
}

export interface ExampleAssetItem {
  id: string;
  url: string;
  title: { en: string; ar: string };
  category: { en: string; ar: string };
}

export const CURATED_EXAMPLES: ExampleAssetItem[] = [
  {
    id: 'flower',
    url: '/src/assets/images/example_flower_1795890790079.jpg',
    title: { en: 'Magenta Hibiscus Flower', ar: 'زهرة الكركديه الأرجوانية' },
    category: { en: 'Botany & Plants', ar: 'نباتات وزهور' },
  },
  {
    id: 'dog',
    url: '/src/assets/images/example_dog_1795890790583.jpg',
    title: { en: 'Golden Retriever in Autumn Park', ar: 'كلب غولدن ريتريفر في الخريف' },
    category: { en: 'Animals & Wildlife', ar: 'حيوانات' },
  },
  {
    id: 'car',
    url: '/src/assets/images/example_car_1795890792546.jpg',
    title: { en: 'Crimson Sports Coupe', ar: 'سيارة كوبيه رياضية حمراء' },
    category: { en: 'Vehicles & Automotive', ar: 'مركبات وسيارات' },
  },
  {
    id: 'food',
    url: '/src/assets/images/example_food_1795890791975.jpg',
    title: { en: 'Grilled Herb Salmon Platter', ar: 'طبق سلمون مشوي بالأعشاب' },
    category: { en: 'Food & Culinary', ar: 'أطعمة وأطباق' },
  },
  {
    id: 'landmark',
    url: '/src/assets/images/example_landmark_1795890794560.jpg',
    title: { en: 'Classical Stone Courtyard Archway', ar: 'فناء معماري حجري كلاسيكي' },
    category: { en: 'Architecture & Landmarks', ar: 'عمارة ومعالم' },
  },
  {
    id: 'gadget_ocr',
    url: '/src/assets/images/example_document_gadget_1795890792788.jpg',
    title: { en: 'Smartphone & Printed Tasting Card (OCR)', ar: 'هاتف ذكي وبطاقة قهوة مطبوعة (OCR)' },
    category: { en: 'Electronics & Visible Text', ar: 'إلكترونيات ونصوص' },
  },
];

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

/**
 * Validates and optimizes an image file on the client before sending to the backend.
 * Resizes images larger than 1600px while preserving visual clarity and OCR legibility.
 */
export async function processUploadedFile(
  file: File,
  language: SupportedLanguage,
): Promise<ClientImageItem> {
  const mimeLower = file.type.toLowerCase();
  if (!ALLOWED_TYPES.has(mimeLower)) {
    throw new Error(
      language === 'ar'
        ? `صيغة الملف "${file.name}" غير مدعومة. الصيغ المدعومة: JPEG, PNG, WEBP.`
        : `Unsupported file format for "${file.name}". Please upload JPEG, PNG, or WEBP.`,
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    throw new Error(
      language === 'ar'
        ? `حجم الملف "${file.name}" يتجاوز الحد الأقصى المسموح به (10 ميجابايت).`
        : `File "${file.name}" exceeds the maximum allowed size of 10 MB.`,
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () =>
      reject(
        new Error(
          language === 'ar'
            ? `تعذّر فتح الصورة "${file.name}". تأكد من أن الملف غير تالف.`
            : `Could not decode image "${file.name}". Please ensure the file is not corrupted.`,
        ),
      );
    el.src = dataUrl;
  });

  const maxDim = 1600;
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (Math.max(targetW, targetH) > maxDim) {
    const scale = maxDim / Math.max(targetW, targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const outputMime: 'image/jpeg' | 'image/png' | 'image/webp' =
    mimeLower === 'image/png'
      ? 'image/png'
      : mimeLower === 'image/webp'
        ? 'image/webp'
        : 'image/jpeg';

  const optimizedDataUrl = canvas.toDataURL(outputMime, 0.88);
  const base64Data = optimizedDataUrl.split(',')[1] || '';

  return {
    id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mimeType: outputMime,
    data: base64Data,
    previewUrl: optimizedDataUrl,
    sizeBytes: file.size,
    width: targetW,
    height: targetH,
  };
}

export async function loadExampleAsClientImage(
  example: ExampleAssetItem,
  language: SupportedLanguage,
): Promise<ClientImageItem> {
  const response = await fetch(example.url);
  if (!response.ok) {
    throw new Error('Failed to load example image asset.');
  }
  const blob = await response.blob();
  const file = new File([blob], `${example.id}.jpg`, { type: 'image/jpeg' });
  return processUploadedFile(file, language);
}
