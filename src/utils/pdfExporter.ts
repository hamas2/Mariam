import { jsPDF } from 'jspdf';
import type {
  FlowerClassificationResult,
  ImageAnalysisResult,
  SupportedLanguage,
} from '../../shared/types.ts';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = (text || '').split(/\n+/);
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    const words = paragraph.trim().split(/\s+/);
    if (words.length === 0 || (words.length === 1 && words[0] === '')) {
      continue;
    }
    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${currentLine} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);
  }

  return lines;
}

export async function exportFlowerReportToPdf(params: {
  result: FlowerClassificationResult;
  imageDataUrl: string;
  language: SupportedLanguage;
}): Promise<void> {
  const { result, imageDataUrl, language } = params;
  const isAr = language === 'ar';

  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header accent bar
  ctx.fillStyle = '#4F46E5';
  ctx.fillRect(0, 0, canvas.width, 14);

  const marginX = 80;
  const contentWidth = canvas.width - marginX * 2;
  let cursorY = 75;

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  const anchorX = isAr ? canvas.width - marginX : marginX;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 38px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr
      ? 'تقرير تصنيف الزهور بالذكاء الاصطناعي — AI Flower Classifier'
      : 'AI Flower Classifier — Botanical Vision Report',
    anchorX,
    cursorY,
  );

  cursorY += 36;
  ctx.fillStyle = '#64748B';
  ctx.font = '20px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    `${new Date(result.analyzedAt).toLocaleString()} · Model: ${result.model}`,
    anchorX,
    cursorY,
  );

  cursorY += 30;

  // Draw uploaded image
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imageDataUrl;
    });
    const boxH = 380;
    const ratio = Math.min(contentWidth / img.width, boxH / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const drawX = (canvas.width - drawW) / 2;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(marginX, cursorY, contentWidth, boxH + 20);
    ctx.drawImage(img, drawX, cursorY + 10, drawW, drawH);
    cursorY += boxH + 55;
  } catch {
    cursorY += 20;
  }

  // Prediction Box
  ctx.fillStyle = '#F0FDF4';
  ctx.fillRect(marginX, cursorY, contentWidth, 130);
  ctx.strokeStyle = '#86EFAC';
  ctx.lineWidth = 2;
  ctx.strokeRect(marginX, cursorY, contentWidth, 130);

  ctx.fillStyle = '#166534';
  ctx.font = 'bold 34px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr
      ? `النتيجة (Prediction): ${result.predictedClass}`
      : `Prediction: ${result.predictedClass}`,
    isAr ? canvas.width - marginX - 28 : marginX + 28,
    cursorY + 55,
  );

  ctx.font = 'bold 24px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr
      ? `نسبة ثقة النموذج (Confidence): ${result.confidencePercentage}% · الاسم العلمي: ${result.scientificName}`
      : `Model Confidence: ${result.confidencePercentage}% · Scientific Name: ${result.scientificName}`,
    isAr ? canvas.width - marginX - 28 : marginX + 28,
    cursorY + 100,
  );

  cursorY += 175;

  // 3-Class Probabilities
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr
      ? 'توزيع الاحتمالات لأنواع زهرة السوسن الثلاثة (Iris Probabilities):'
      : '3-Class Iris Dataset Probability Distribution:',
    anchorX,
    cursorY,
  );
  cursorY += 40;

  const probs = [
    { label: 'Iris Setosa', value: result.irisProbabilities.irisSetosa },
    { label: 'Iris Versicolor', value: result.irisProbabilities.irisVersicolor },
    { label: 'Iris Virginica', value: result.irisProbabilities.irisVirginica },
  ];

  for (const item of probs) {
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${item.label}: ${item.value}%`, anchorX, cursorY);
    cursorY += 14;

    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(marginX, cursorY, contentWidth, 18);
    ctx.fillStyle = '#4F46E5';
    const barW = Math.max(6, (Math.min(100, Math.max(0, item.value)) / 100) * contentWidth);
    ctx.fillRect(isAr ? canvas.width - marginX - barW : marginX, cursorY, barW, 18);
    cursorY += 44;
  }

  cursorY += 20;

  // Summary En & Ar
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr ? 'التحليل البصري والخصائص:' : 'Visual Botanical Summary:',
    anchorX,
    cursorY,
  );
  cursorY += 36;

  ctx.fillStyle = '#334155';
  ctx.font = '22px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  const summaryText = isAr ? result.summaryAr : result.summaryEn;
  const wrappedSummary = wrapTextLines(ctx, summaryText, contentWidth);
  for (const line of wrappedSummary) {
    ctx.fillText(line, anchorX, cursorY);
    cursorY += 32;
  }

  cursorY += 24;
  const traits = isAr ? result.visualTraitsAr : result.visualTraitsEn;
  for (const trait of traits.slice(0, 5)) {
    const lines = wrapTextLines(ctx, `• ${trait}`, contentWidth);
    for (const line of lines) {
      if (cursorY < canvas.height - 60) {
        ctx.fillText(line, anchorX, cursorY);
        cursorY += 30;
      }
    }
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH);
  pdf.save(`ai-flower-classifier-${result.predictedClass.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

export async function exportUniversalAnalysisToPdf(params: {
  result: ImageAnalysisResult;
  imageDataUrl: string;
}): Promise<void> {
  const { result, imageDataUrl } = params;
  const isAr = result.language === 'ar';

  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(0, 0, canvas.width, 14);

  const marginX = 80;
  const contentWidth = canvas.width - marginX * 2;
  let cursorY = 75;

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  const anchorX = isAr ? canvas.width - marginX : marginX;

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 36px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    isAr ? 'تقرير تحليل الصورة الشامل — Vision AI' : 'Vision AI — Universal Image Analysis Report',
    anchorX,
    cursorY,
  );

  cursorY += 36;
  ctx.fillStyle = '#64748B';
  ctx.font = '20px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    `${result.category} · ${new Date(result.analyzedAt).toLocaleString()}`,
    anchorX,
    cursorY,
  );
  cursorY += 30;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imageDataUrl;
    });
    const boxH = 340;
    const ratio = Math.min(contentWidth / img.width, boxH / img.height);
    const drawW = img.width * ratio;
    const drawH = img.height * ratio;
    const drawX = (canvas.width - drawW) / 2;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(marginX, cursorY, contentWidth, boxH + 16);
    ctx.drawImage(img, drawX, cursorY + 8, drawW, drawH);
    cursorY += boxH + 52;
  } catch {
    cursorY += 20;
  }

  const sections: Array<{ title: string; body: string }> = [
    {
      title: isAr ? 'التعريف الرئيسي (Main Identification)' : '1. Main Identification',
      body: `${result.mainIdentification} — ${result.specificIdentification}`,
    },
    {
      title: isAr ? 'الوصف التفصيلي (Detailed Description)' : '2. Detailed Description',
      body: result.detailedDescription,
    },
    {
      title: isAr ? 'السياق والمشهد (Scene Context)' : '3. Scene Context',
      body: result.context,
    },
    {
      title: isAr ? 'النصوص المستخرجة (Visible Text / OCR)' : '4. Extracted Visible Text',
      body: result.visibleText || (isAr ? 'لا يوجد نص مرئي' : 'No readable text detected'),
    },
    {
      title: isAr ? 'حدود التحليل (Limitations)' : '5. Identification Limitations',
      body: result.limitations.join(' • '),
    },
  ];

  for (const sec of sections) {
    if (cursorY > canvas.height - 140) break;
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 25px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(sec.title, anchorX, cursorY);
    cursorY += 32;

    ctx.fillStyle = '#334155';
    ctx.font = '21px "Plus Jakarta Sans", "IBM Plex Sans Arabic", sans-serif';
    const lines = wrapTextLines(ctx, sec.body, contentWidth).slice(0, 5);
    for (const line of lines) {
      ctx.fillText(line, anchorX, cursorY);
      cursorY += 29;
    }
    cursorY += 22;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pdfW, pdfH);
  pdf.save('vision-ai-analysis-report.pdf');
}
