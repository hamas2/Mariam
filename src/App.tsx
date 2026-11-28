import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileDown,
  Globe,
  Moon,
  RefreshCw,
  Share2,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  FlowerClassificationResult,
  SupportedLanguage,
} from '../shared/types.ts';
import { MlpVsCnnTab } from './components/MlpVsCnnTab.tsx';
import { UniversalVisionTab } from './components/UniversalVisionTab.tsx';
import {
  type ProcessedClientImage,
  processUploadedFile,
  toEncodedPayload,
} from './utils/imageOptimizer.ts';
import { exportFlowerReportToPdf } from './utils/pdfExporter.ts';

type WorkspaceTab = 'flower' | 'mlp_vs_cnn' | 'universal';

interface RecentHistoryEntry {
  id: string;
  fileName: string;
  previewDataUrl: string;
  result: FlowerClassificationResult;
}

const HISTORY_STORAGE_KEY = 'ai_flower_classifier_history_v2';

export default function App() {
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('flower');

  // Primary AI Flower Classifier state (Upload-only, no pre-loaded sample images)
  const [currentImage, setCurrentImage] = useState<ProcessedClientImage | null>(
    null,
  );
  const [flowerResult, setFlowerResult] =
    useState<FlowerClassificationResult | null>(null);
  const [isClassifying, setIsClassifying] = useState<boolean>(false);
  const [processingStage, setProcessingStage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedResult, setCopiedResult] = useState<boolean>(false);
  const [sharedResult, setSharedResult] = useState<boolean>(false);

  // Recent analysis history from user uploads
  const [recentHistory, setRecentHistory] = useState<RecentHistoryEntry[]>([]);

  const flowerInputRef = useRef<HTMLInputElement | null>(null);
  const isAr = language === 'ar';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
  }, [language, isAr]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentHistory(parsed.slice(0, 6));
        }
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const saveToHistory = (
    img: ProcessedClientImage,
    res: FlowerClassificationResult,
  ) => {
    const newEntry: RecentHistoryEntry = {
      id: `${Date.now()}`,
      fileName: img.name,
      previewDataUrl: img.thumbnailDataUrl,
      result: res,
    };
    setRecentHistory((prev) => {
      const next = [
        newEntry,
        ...prev.filter((item) => item.fileName !== img.name),
      ].slice(0, 6);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota limits
      }
      return next;
    });
  };

  const handleFlowerFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processUploadedFile(file);
      setCurrentImage(processed);
      await runLiveFlowerClassification(processed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Invalid image file uploaded',
      );
    }
  };

  const runLiveFlowerClassification = async (
    targetImg?: ProcessedClientImage,
  ) => {
    const img = targetImg ?? currentImage;
    if (!img || isClassifying) return;

    setIsClassifying(true);
    setErrorMsg(null);
    setProcessingStage(
      isAr
        ? '1/2 فحص الصورة واستخراج شكل البتلات والسبلات...'
        : '1/2 Inspecting flower petals, sepal falls & color pattern...',
    );

    const stageTimer = setTimeout(() => {
      setProcessingStage(
        isAr
          ? '2/2 مقارنة الخصائص البصرية مع Iris Setosa و Versicolor و Virginica...'
          : '2/2 Matching visual traits against Iris Setosa, Versicolor & Virginica...',
      );
    }, 850);

    try {
      const response = await fetch('/api/classify-flower', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: toEncodedPayload(img),
          language,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Classification request failed');
      }
      setFlowerResult(data);
      saveToHistory(img, data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not classify image',
      );
    } finally {
      clearTimeout(stageTimer);
      setIsClassifying(false);
      setProcessingStage('');
    }
  };

  const handleCopyFlowerResult = async () => {
    if (!flowerResult) return;
    const text = `Prediction: ${flowerResult.predictedClass}\nConfidence: ${flowerResult.confidencePercentage}%\nIris Setosa: ${flowerResult.irisProbabilities.irisSetosa}% | Iris Versicolor: ${flowerResult.irisProbabilities.irisVersicolor}% | Iris Virginica: ${flowerResult.irisProbabilities.irisVirginica}%\n\n${isAr ? flowerResult.summaryAr : flowerResult.summaryEn}`;
    await navigator.clipboard.writeText(text);
    setCopiedResult(true);
    setTimeout(() => setCopiedResult(false), 2000);
  };

  const handleShareFlowerResult = async () => {
    if (!flowerResult) return;
    const shareText = `AI Flower Classifier — Prediction: ${flowerResult.predictedClass} (${flowerResult.confidencePercentage}% confidence).\n${isAr ? flowerResult.summaryAr : flowerResult.summaryEn}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Prediction: ${flowerResult.predictedClass}`,
          text: shareText,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await navigator.clipboard.writeText(shareText);
    setSharedResult(true);
    setTimeout(() => setSharedResult(false), 2000);
  };

  const handleResetAnalysis = () => {
    setCurrentImage(null);
    setFlowerResult(null);
    setErrorMsg(null);
    if (flowerInputRef.current) {
      flowerInputRef.current.value = '';
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Streamlit Signature Top Accent Line */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF4B4B] via-[#FF8F00] to-[#4F46E5]" />

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-30">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('flower');
          }}
          className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
        >
          AI Flower Classifier
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            type="button"
            onClick={() => setActiveTab('flower')}
            className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'flower'
                ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-[#FF4B4B]'
                : ''
            }`}
          >
            {isAr ? 'مصنّف الزهور' : 'Flower Classifier'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mlp_vs_cnn')}
            className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'mlp_vs_cnn'
                ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-[#FF4B4B]'
                : ''
            }`}
          >
            {isAr ? 'الأرقام مقابل الصور' : 'MLP vs Image AI'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('universal')}
            className={`hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'universal'
                ? 'text-slate-900 dark:text-white underline underline-offset-8 decoration-2 decoration-[#FF4B4B]'
                : ''
            }`}
          >
            {isAr ? 'تحليل شامل لأي صورة' : 'Universal Vision'}
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('flower');
              flowerInputRef.current?.click();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#FF4B4B] hover:bg-[#E03E3E] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isAr ? 'رفع صورة زهرة' : 'Upload Flower Image'}</span>
          </button>
        </div>
      </header>

      {/* Main Streamlit Layout: Sidebar + Centered Main Canvas */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Streamlit-Style Academic Sidebar */}
        <aside className="w-full lg:w-72 border-b lg:border-b-0 lg:border-e border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 p-5 space-y-6 shrink-0">
          {/* Language & Theme Controls */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAr ? 'إعدادات العرض واللغة' : 'Display & Language'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setLanguage(isAr ? 'en' : 'ar')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{isAr ? 'English (LTR)' : 'العربية (RTL)'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                aria-label="Toggle color theme"
                className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                {darkMode ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Project Views */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAr ? 'أقسام المشروع' : 'Project Views'}
            </div>
            {(
              [
                {
                  id: 'flower',
                  en: '1. AI Flower Classifier (Iris)',
                  ar: '1. مصنّف الزهور (Iris Classifier)',
                },
                {
                  id: 'mlp_vs_cnn',
                  en: '2. MLPClassifier vs Image AI',
                  ar: '2. مقارنة MLPClassifier مع الصور',
                },
                {
                  id: 'universal',
                  en: '3. Universal Vision AI & OCR',
                  ar: '3. تحليل شامل لأي صورة + OCR',
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full text-start px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === item.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {isAr ? item.ar : item.en}
              </button>
            ))}
          </div>

          {/* Clean Text-Only Botanical Guide for the 3 Target Iris Species */}
          <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {isAr
                ? 'الأنواع الثلاثة المدعومة (Target Iris Classes)'
                : 'Supported Iris Species'}
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  1. Iris Setosa
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'سبلات بنفسجية داكنة مع قاعدة بيضاء وبتلات داخلية صغيرة جداً'
                    : 'Deep violet falls, white-veined base, tiny bristle-like inner petals'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  2. Iris Versicolor
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'لون أزرق خزامي مع بقعة صفراء عريضة وعروق داكنة في القاعدة'
                    : 'Lavender-blue falls with bold yellow signal blotch & purple veins'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  3. Iris Virginica
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'بتلات كبيرة بنفسجية فاتحة مع خط أصفر ذهبي رفيع في المنتصف'
                    : 'Large violet-lavender falls with narrow golden-yellow signal crest'}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Uploads History */}
          {recentHistory.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isAr ? 'آخر الصور المرفوعة' : 'Recent Uploads'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRecentHistory([]);
                    localStorage.removeItem(HISTORY_STORAGE_KEY);
                  }}
                  className="text-[11px] text-slate-400 hover:text-red-500 transition-colors"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              </div>
              <div className="space-y-1.5">
                {recentHistory.slice(0, 4).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      setActiveTab('flower');
                      setFlowerResult(entry.result);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs hover:bg-slate-200/60 dark:hover:bg-slate-800 text-start"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {entry.result.predictedClass}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {entry.result.confidencePercentage}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Centered Main Streamlit Content Viewport */}
        <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-8">
          {activeTab === 'flower' && (
            <div className="space-y-8">
              {/* Exact Project Title Block */}
              <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  <span>Streamlit Web Interface</span>
                  <span className="mx-1.5">·</span>
                  <span>Iris Setosa</span>
                  <span className="mx-1.5">·</span>
                  <span>Iris Versicolor</span>
                  <span className="mx-1.5">·</span>
                  <span>Iris Virginica</span>
                </div>
                <h1
                  className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  AI Flower Classifier
                </h1>
                <p className="text-base text-slate-600 dark:text-slate-300 mt-1">
                  Upload an image to identify the flower
                </p>
                <p
                  dir="rtl"
                  className="text-base font-semibold text-indigo-600 dark:text-indigo-400 mt-1"
                >
                  اختاري صورة الزهرة ليقوم نموذج الذكاء الاصطناعي بتحليلها وعرض نوعها ونسبة الثقة
                </p>
              </div>

              {/* Upload Flower Image Widget (Upload Only, No Bundled Sample Photos) */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <label className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Upload Flower Image · اختاري صورة الزهرة
                  </label>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    JPG, JPEG, PNG, WEBP · Max 10MB
                  </span>
                </div>

                <input
                  ref={flowerInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handleFlowerFileUpload(e.target.files?.[0])}
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFlowerFileUpload(e.dataTransfer.files?.[0]);
                  }}
                  className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#FF4B4B] dark:hover:border-[#FF4B4B] rounded-xl p-8 text-center bg-slate-50/70 dark:bg-slate-950/40 transition-colors"
                >
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {isAr
                      ? 'اسحبي وأفلتي صورة الزهرة هنا أو اضغطي على الزر بالأسفل لرفع الصورة من جهازك'
                      : 'Drag and drop flower image here, or click below to upload from your device'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                    {isAr
                      ? 'يتعرف على Iris Setosa و Iris Versicolor و Iris Virginica وأي زهرة أخرى'
                      : 'Identifies Iris Setosa, Iris Versicolor, Iris Virginica, or any flower photo'}
                  </p>

                  <button
                    type="button"
                    onClick={() => flowerInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#FF4B4B] hover:bg-[#E03E3E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Flower Image · اختاري صورة الزهرة</span>
                  </button>
                </div>
              </div>

              {/* Error Banner */}
              {errorMsg && (
                <div className="border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 rounded-xl p-4 flex items-center justify-between gap-4 text-sm">
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => runLiveFlowerClassification()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-100 dark:bg-red-900/60 hover:bg-red-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isAr ? 'إعادة المحاولة' : 'Retry Analysis'}
                  </button>
                </div>
              )}

              {/* Image Preview + Classification Result */}
              {currentImage && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Uploaded Flower Preview */}
                  <div className="md:col-span-5 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-white dark:bg-slate-900">
                    <div className="rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950 mb-3">
                      <img
                        src={currentImage.previewDataUrl}
                        alt={currentImage.name}
                        className="w-full max-h-72 object-contain mx-auto"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-3">
                      <span className="truncate font-medium">
                        {currentImage.name}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">
                        {currentImage.width}×{currentImage.height}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isClassifying}
                        onClick={() => runLiveFlowerClassification()}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            isClassifying ? 'animate-spin' : ''
                          }`}
                        />
                        <span>
                          {isClassifying
                            ? isAr
                              ? 'جاري التحليل...'
                              : 'Analyzing...'
                            : isAr
                              ? 'إعادة تحليل الصورة'
                              : 'Re-Analyze Image'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetAnalysis}
                        aria-label="Clear image"
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Prediction Banner, Confidence, Probabilities, Export PDF & Copy */}
                  <div className="md:col-span-7 space-y-5">
                    {isClassifying ? (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-8 bg-white dark:bg-slate-900 text-center space-y-3">
                        <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin mx-auto" />
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {isAr
                            ? 'جاري تحليل صورة الزهرة...'
                            : 'Analyzing Flower Image with Vision AI...'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {processingStage}
                        </div>
                      </div>
                    ) : (
                      flowerResult && (
                        <>
                          {/* Prediction Card */}
                          <div className="border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/80 dark:bg-emerald-950/30 rounded-xl p-5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                              <span>
                                {isAr
                                  ? 'نتيجة تصنيف الزهرة • AI Classification Result'
                                  : 'AI Flower Classification Result'}
                              </span>
                              <span className="font-mono tabular-nums">
                                {flowerResult.scientificName}
                              </span>
                            </div>

                            <h2 className="text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-emerald-100 mt-1">
                              Prediction:{' '}
                              {flowerResult.predictedClass ===
                              'Other Flower / Object'
                                ? flowerResult.detectedCommonName
                                : flowerResult.predictedClass}
                            </h2>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                              <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-200 font-mono tabular-nums">
                                {isAr
                                  ? `نسبة ثقة النموذج: ${flowerResult.confidencePercentage}%`
                                  : `Model Confidence (نسبة ثقة النموذج): ${flowerResult.confidencePercentage}%`}
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={handleCopyFlowerResult}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-white/80 dark:bg-slate-900 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                                >
                                  {copiedResult ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleShareFlowerResult}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 bg-white/80 dark:bg-slate-900 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-white transition-colors whitespace-nowrap shrink-0"
                                >
                                  {sharedResult ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <Share2 className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isAr ? 'مشاركة' : 'Share'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    exportFlowerReportToPdf({
                                      result: flowerResult,
                                      imageDataUrl:
                                        currentImage.previewDataUrl,
                                      language,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                  <span>
                                    {isAr ? 'تصدير PDF' : 'Export PDF'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* 3-Class Probability Distribution */}
                          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-3">
                            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              {isAr
                                ? 'توزيع الاحتمالات للأنواع الثلاثة (3-Class Iris Probability Breakdown)'
                                : '3-Class Iris Probability Distribution'}
                            </div>

                            {(
                              [
                                {
                                  label: 'Iris Setosa',
                                  val: flowerResult.irisProbabilities
                                    .irisSetosa,
                                },
                                {
                                  label: 'Iris Versicolor',
                                  val: flowerResult.irisProbabilities
                                    .irisVersicolor,
                                },
                                {
                                  label: 'Iris Virginica',
                                  val: flowerResult.irisProbabilities
                                    .irisVirginica,
                                },
                              ] as const
                            ).map((item) => (
                              <div key={item.label} className="space-y-1">
                                <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                                  <span>{item.label}</span>
                                  <span>{item.val}%</span>
                                </div>
                                <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        Math.max(0, item.val),
                                      )}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Bilingual Visual Explanation & Morphology */}
                          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900 space-y-4">
                            <div>
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                                Visual Explanation (English)
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                {flowerResult.summaryEn}
                              </p>
                            </div>

                            <div
                              dir="rtl"
                              className="pt-3 border-t border-slate-200 dark:border-slate-800"
                            >
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                                التفسير البصري للنتيجة (بالعربية)
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                {flowerResult.summaryAr}
                              </p>
                            </div>

                            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                                <div className="text-slate-500 dark:text-slate-400">
                                  {isAr ? 'السبلات الخارجية' : 'Outer Sepals'}
                                </div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                                  {
                                    flowerResult.estimatedMorphology
                                      .sepalCharacteristics
                                  }
                                </div>
                              </div>
                              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                                <div className="text-slate-500 dark:text-slate-400">
                                  {isAr ? 'البتلات الداخلية' : 'Inner Petals'}
                                </div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                                  {
                                    flowerResult.estimatedMorphology
                                      .petalCharacteristics
                                  }
                                </div>
                              </div>
                              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                                <div className="text-slate-500 dark:text-slate-400">
                                  {isAr ? 'نمط قاعدة البتلة' : 'Signal Pattern'}
                                </div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                                  {
                                    flowerResult.estimatedMorphology
                                      .signalPatchPattern
                                  }
                                </div>
                              </div>
                            </div>
                          </div>
                        </>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'mlp_vs_cnn' && (
            <MlpVsCnnTab
              language={language}
              onSwitchToUpload={() => {
                setActiveTab('flower');
                setTimeout(() => flowerInputRef.current?.click(), 100);
              }}
            />
          )}

          {activeTab === 'universal' && (
            <UniversalVisionTab language={language} />
          )}
        </main>
      </div>
    </div>
  );
}
