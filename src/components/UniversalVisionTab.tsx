import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileDown,
  RefreshCw,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AnalysisFocusMode,
  ImageAnalysisResult,
  ImageComparisonResult,
  SupportedLanguage,
} from '../../shared/types.ts';
import {
  type ProcessedClientImage,
  processUploadedFile,
  toEncodedPayload,
} from '../utils/imageOptimizer.ts';
import { exportUniversalAnalysisToPdf } from '../utils/pdfExporter.ts';

interface UniversalVisionTabProps {
  language: SupportedLanguage;
}

export const UniversalVisionTab: React.FC<UniversalVisionTabProps> = ({
  language,
}) => {
  const isAr = language === 'ar';
  const [subMode, setSubMode] = useState<'analyze' | 'compare'>('analyze');
  const [focusMode, setFocusMode] = useState<AnalysisFocusMode>('comprehensive');

  // Single / Multi-image analysis state (upload only)
  const [images, setImages] = useState<ProcessedClientImage[]>([]);
  const [analysisResult, setAnalysisResult] =
    useState<ImageAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [sharedStatus, setSharedStatus] = useState(false);

  // Two-image comparison state
  const [compareImageA, setCompareImageA] =
    useState<ProcessedClientImage | null>(null);
  const [compareImageB, setCompareImageB] =
    useState<ProcessedClientImage | null>(null);
  const [comparisonResult, setComparisonResult] =
    useState<ImageComparisonResult | null>(null);
  const [isComparing, setIsComparing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const compareInputARef = useRef<HTMLInputElement | null>(null);
  const compareInputBRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    try {
      const selected = Array.from(fileList).slice(0, 4);
      const processed = await Promise.all(selected.map(processUploadedFile));
      setImages(processed);
      setAnalysisResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load image');
    }
  };

  const handleRunUniversalAnalysis = async (
    overrideImages?: ProcessedClientImage[],
  ) => {
    const targetImages = overrideImages ?? images;
    if (targetImages.length === 0 || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: targetImages.map(toEncodedPayload),
          language,
          focusMode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to analyze image');
      }
      setAnalysisResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleRunComparison = async () => {
    if (!compareImageA || !compareImageB || isComparing) return;
    setIsComparing(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageA: toEncodedPayload(compareImageA),
          imageB: toEncodedPayload(compareImageB),
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to compare images');
      }
      setComparisonResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Comparison failed');
    } finally {
      setIsComparing(false);
    }
  };

  const handleCopyAnalysis = async () => {
    if (!analysisResult) return;
    const text = `${analysisResult.mainIdentification}\n${analysisResult.specificIdentification}\nCategory: ${analysisResult.category}\n\n${analysisResult.detailedDescription}`;
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleShareAnalysis = async () => {
    if (!analysisResult) return;
    const shareText = `${analysisResult.mainIdentification} (${analysisResult.category}): ${analysisResult.detailedDescription}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: analysisResult.mainIdentification,
          text: shareText,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareText);
    setSharedStatus(true);
    setTimeout(() => setSharedStatus(false), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Mode Switcher */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {isAr
              ? 'الفهم البصري الشامل لأي صورة (Universal Image Analyzer)'
              : 'Universal Multimodal Image Understanding & Comparison'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAr
              ? 'ارفعي أي صورة من جهازك (نباتات، حيوانات، سيارات، طعام، معالم، مستندات ونصوص OCR) لتحليلها أو مقارنة صورتين'
              : 'Upload any image from your device (plants, wildlife, vehicles, dishes, landmarks, documents & OCR text) or compare two images side-by-side'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setSubMode('analyze')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subMode === 'analyze'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {isAr ? 'تحليل شامل (1-4 صور)' : 'Universal Analyze (1–4 Images)'}
          </button>
          <button
            type="button"
            onClick={() => setSubMode('compare')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subMode === 'compare'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {isAr ? 'مقارنة صورتين' : 'Compare Two Images'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 rounded-xl p-4 flex items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              subMode === 'analyze'
                ? handleRunUniversalAnalysis()
                : handleRunComparison()
            }
            className="px-3 py-1 text-xs font-semibold rounded-md bg-red-100 dark:bg-red-900/50 hover:bg-red-200 transition-colors whitespace-nowrap shrink-0"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}

      {subMode === 'analyze' ? (
        <div className="space-y-6">
          {/* Focus Mode & Upload Box (Upload Only) */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {isAr ? 'تركيز التحليل:' : 'Analysis Focus:'}
              </span>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    {
                      id: 'comprehensive',
                      en: 'Comprehensive (10 Sections)',
                      ar: 'شامل (10 أقسام)',
                    },
                    { id: 'ocr', en: 'Extract Text (OCR)', ar: 'استخراج النصوص (OCR)' },
                    {
                      id: 'detailed_description',
                      en: 'Detailed Visual Description',
                      ar: 'وصف بصري مفصل',
                    },
                    {
                      id: 'complex_scene',
                      en: 'Complex Scene Objects',
                      ar: 'تفكيك المشاهد المعقدة',
                    },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setFocusMode(mode.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      focusMode === mode.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {isAr ? mode.ar : mode.en}
                  </button>
                ))}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilesSelected(e.dataTransfer.files);
              }}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center bg-slate-50/50 dark:bg-slate-950/30"
            >
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
                {isAr
                  ? 'اسحبي وأفلتي أي صورة هنا (أو حتى 4 صور معاً)'
                  : 'Drag and drop any image here (up to 4 images at once)'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                JPG, JPEG, PNG, WEBP · Max 10 MB
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF4B4B] hover:bg-[#E03E3E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>{isAr ? 'رفع صورة من الجهاز' : 'Upload Image(s)'}</span>
              </button>
            </div>

            {/* Selected Images Preview */}
            {images.length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className="flex items-center gap-2.5 border border-slate-200 dark:border-slate-800 rounded-lg p-2"
                    >
                      <img
                        src={img.previewDataUrl}
                        alt={img.name}
                        className="w-14 h-14 object-cover rounded-md"
                      />
                      <div className="text-xs">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                          {img.name}
                        </div>
                        <div className="text-slate-500 font-mono tabular-nums">
                          {img.width}×{img.height}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImages([]);
                      setAnalysisResult(null);
                    }}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 transition-colors"
                    aria-label="Clear images"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => handleRunUniversalAnalysis()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {isAnalyzing
                        ? isAr
                          ? 'جاري تحليل الصورة...'
                          : 'Analyzing Visual Content...'
                        : isAr
                          ? 'تحليل الصورة الآن'
                          : 'Analyze Image Now'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 10-Section Universal Analysis Result (No Chat Box, Full PDF & Copy & Share) */}
          {analysisResult && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span>{analysisResult.category}</span>
                    <span className="mx-1.5">·</span>
                    <span>
                      {analysisResult.certaintyLevel === 'high'
                        ? isAr
                          ? 'تطابق بصري واضح'
                          : 'High Visual Certainty'
                        : analysisResult.certaintyLevel === 'moderate'
                          ? isAr
                            ? 'يقين متوسط'
                            : 'Moderate Certainty'
                          : isAr
                            ? 'أدلة بصرية محدودة'
                            : 'Limited Visual Evidence'}
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {analysisResult.mainIdentification}
                  </h3>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {analysisResult.specificIdentification}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAnalysis}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedSummary ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? 'نسخ' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareAnalysis}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    {sharedStatus ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? 'مشاركة' : 'Share'}</span>
                  </button>
                  {images[0] && (
                    <button
                      type="button"
                      onClick={() =>
                        exportUniversalAnalysisToPdf({
                          result: analysisResult,
                          imageDataUrl: images[0].previewDataUrl,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تحميل PDF' : 'Export PDF'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                    {isAr ? 'الوصف التفصيلي' : 'Detailed Description'}
                  </h4>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {analysisResult.detailedDescription}
                  </p>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-1.5">
                    {isAr ? 'السياق العام للمشهد' : 'Scene Context'}
                  </h4>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {analysisResult.context}
                  </p>
                </div>
              </div>

              {/* Specialized Details (if relevant) */}
              {analysisResult.specializedDetails && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                    {analysisResult.specializedDetails.domainTitle}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {analysisResult.specializedDetails.fields.map((f, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs"
                      >
                        <div className="text-slate-500 dark:text-slate-400">
                          {f.label}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                          {f.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Extracted Visible Text (OCR) */}
              {analysisResult.visibleText && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2">
                    {isAr
                      ? 'النصوص المرئية المستخرجة (OCR)'
                      : 'Extracted Visible Text (OCR)'}
                  </h4>
                  <pre className="p-3 rounded-lg bg-slate-100 dark:bg-slate-950 font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {analysisResult.visibleText}
                  </pre>
                </div>
              )}

              {/* Interesting Facts & Limitations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">
                    {isAr ? 'معلومات وحقائق مفيدة' : 'Interesting Facts'}
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                    {analysisResult.interestingFacts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 mb-2">
                    {isAr
                      ? 'حدود التحليل البصري (Identification Limitations)'
                      : 'Identification Limitations'}
                  </h4>
                  <ul className="space-y-1.5 text-slate-600 dark:text-slate-300 list-disc list-inside">
                    {analysisResult.limitations.map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Side-by-Side Image Comparison Mode */
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Image A */}
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {isAr ? 'الصورة الأولى (Image A)' : 'Image A'}
              </div>
              <input
                ref={compareInputARef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setCompareImageA(await processUploadedFile(file));
                }}
              />
              {compareImageA ? (
                <img
                  src={compareImageA.previewDataUrl}
                  alt="Image A"
                  className="h-44 mx-auto object-contain rounded-lg mb-3"
                />
              ) : null}
              <button
                type="button"
                onClick={() => compareInputARef.current?.click()}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {compareImageA
                  ? isAr
                    ? 'تغيير الصورة أ'
                    : 'Replace Image A'
                  : isAr
                    ? 'رفع الصورة أ'
                    : 'Select Image A'}
              </button>
            </div>

            {/* Image B */}
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {isAr ? 'الصورة الثانية (Image B)' : 'Image B'}
              </div>
              <input
                ref={compareInputBRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setCompareImageB(await processUploadedFile(file));
                }}
              />
              {compareImageB ? (
                <img
                  src={compareImageB.previewDataUrl}
                  alt="Image B"
                  className="h-44 mx-auto object-contain rounded-lg mb-3"
                />
              ) : null}
              <button
                type="button"
                onClick={() => compareInputBRef.current?.click()}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                {compareImageB
                  ? isAr
                    ? 'تغيير الصورة ب'
                    : 'Replace Image B'
                  : isAr
                    ? 'رفع الصورة ب'
                    : 'Select Image B'}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!compareImageA || !compareImageB || isComparing}
              onClick={handleRunComparison}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {isComparing
                ? isAr
                  ? 'جاري المقارنة...'
                  : 'Comparing Images...'
                : isAr
                  ? 'مقارنة الصورتين واكتشاف الفروقات'
                  : 'Compare Images & Identify Differences'}
            </button>
          </div>

          {comparisonResult && (
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4 text-sm">
              <h4 className="font-bold text-slate-900 dark:text-slate-100">
                {isAr ? 'ملخص المقارنة' : 'Comparison Summary'}
              </h4>
              <p className="text-slate-600 dark:text-slate-300">
                {comparisonResult.summary}
              </p>

              {comparisonResult.differences.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                        <th className="py-2 px-3 text-start">
                          {isAr ? 'العنصر' : 'Aspect'}
                        </th>
                        <th className="py-2 px-3 text-start">Image A</th>
                        <th className="py-2 px-3 text-start">Image B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {comparisonResult.differences.map((d, i) => (
                        <tr key={i}>
                          <td className="py-2.5 px-3 font-semibold">{d.aspect}</td>
                          <td className="py-2.5 px-3">{d.imageA}</td>
                          <td className="py-2.5 px-3">{d.imageB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
