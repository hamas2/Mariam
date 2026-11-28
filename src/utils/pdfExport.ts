import { jsPDF } from 'jspdf';
import type { ImageAnalysisResult } from '../../shared/types.ts';

/**
 * Generates a high-DPI A4 PDF report for an image analysis result.
 * Uses an offscreen HTML5 Canvas page renderer so both English (LTR) and
 * connected Arabic (RTL) scripts render crisply without broken glyphs.
 */
export async function exportAnalysisToPdf(
  result: ImageAnalysisResult,
  imagePreviewDataUrl?: string,
): Promise<void> {
  const isRtl = result.language === 'ar';
  const canvas = document.createElement('canvas');
  canvas.width = 1240; // A4 @ ~150 DPI
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available for PDF rendering.');
  }

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top header bar
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, canvas.width, 110);

  const fontStack = isRtl
    ? '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif'
    : '"Plus Jakarta Sans", sans-serif';

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';
  const marginX = isRtl ? canvas.width - 70 : 70;
  const maxTextWidth = canvas.width - 140;

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillText(
    isRtl ? 'Vision AI — تقرير التحليل البصري الذكي' : 'Vision AI — Universal Image Analysis Report',
    marginX,
    68,
  );

  let cursorY = 155;

  const drawWrappedText = (
    text: string,
    font: string,
    color: string,
    lineHeight: number,
    maxLines = 12,
  ) => {
    ctx.font = font;
    ctx.fillStyle = color;
    const words = text.replace(/\s+/g, ' ').trim().split(' ');
    let line = '';
    let linesDrawn = 0;

    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxTextWidth && line) {
        ctx.fillText(line, marginX, cursorY);
        line = words[i];
        cursorY += lineHeight;
        linesDrawn++;
        if (linesDrawn >= maxLines) {
          ctx.fillText('...', marginX, cursorY);
          cursorY += lineHeight;
          return;
        }
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, marginX, cursorY);
      cursorY += lineHeight;
    }
  };

  // Optional thumbnail
  if (imagePreviewDataUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imagePreviewDataUrl;
      });
      const targetH = 220;
      const targetW = Math.min(340, (img.width / img.height) * targetH);
      const imgX = isRtl ? canvas.width - 70 - targetW : 70;
      ctx.drawImage(img, imgX, cursorY - 20, targetW, targetH);
      cursorY += targetH + 25;
    } catch {
      // Ignore image draw failure and continue with text report
    }
  }

  const drawSection = (heading: string, body: string, maxLines = 6) => {
    if (cursorY > canvas.height - 130) return;
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillStyle = '#1D4ED8';
    ctx.fillText(heading, marginX, cursorY);
    cursorY += 32;
    drawWrappedText(body || '—', `400 18px ${fontStack}`, '#1E293B', 28, maxLines);
    cursorY += 16;
  };

  drawSection(
    isRtl ? '1. التحديد الرئيسي والفئة' : '1. Main Identification & Category',
    `${result.mainIdentification} — (${result.category} / ${result.specificIdentification})`,
    3,
  );

  drawSection(
    isRtl ? '2. الوصف التفصيلي' : '2. Detailed Visual Description',
    result.detailedDescription,
    6,
  );

  drawSection(
    isRtl ? '3. مستوى اليقين البصري' : '3. Visual Certainty Assessment',
    `[${result.certaintyLevel.toUpperCase()}] ${result.certaintyExplanation}`,
    3,
  );

  drawSection(
    isRtl ? '4. الخصائص البصرية والسياق' : '4. Visual Characteristics & Context',
    `${result.visualCharacteristics.colors.join(', ')} · ${result.visualCharacteristics.shapesAndStructure}. ${result.context}`,
    5,
  );

  if (result.specializedDetails && result.specializedDetails.fields.length > 0) {
    const specSummary = result.specializedDetails.fields
      .map((f) => `${f.label}: ${f.value}`)
      .join(' | ');
    drawSection(result.specializedDetails.domainTitle, specSummary, 4);
  }

  if (result.visibleText) {
    drawSection(
      isRtl ? '5. النص المستخرج (OCR)' : '5. Extracted Visible Text (OCR)',
      result.visibleText,
      4,
    );
  }

  if (result.limitations.length > 0) {
    drawSection(
      isRtl ? '6. حدود التحديد البصري' : '6. Identification Limitations',
      result.limitations.join(' • '),
      4,
    );
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageWidth, pageHeight);
  pdf.save(`vision-ai-report-${Date.now()}.pdf`);
}
