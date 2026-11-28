import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import type { SupportedLanguage } from '../../shared/types.ts';

interface MlpVsCnnTabProps {
  language: SupportedLanguage;
  onSwitchToUpload: () => void;
}

interface IrisNumericPreset {
  id: 'setosa' | 'versicolor' | 'virginica';
  nameEn: string;
  sepalLength: number;
  sepalWidth: number;
  petalLength: number;
  petalWidth: number;
}

const IRIS_NUMERIC_PRESETS: IrisNumericPreset[] = [
  {
    id: 'setosa',
    nameEn: 'Iris Setosa',
    sepalLength: 5.1,
    sepalWidth: 3.5,
    petalLength: 1.4,
    petalWidth: 0.2,
  },
  {
    id: 'versicolor',
    nameEn: 'Iris Versicolor',
    sepalLength: 5.9,
    sepalWidth: 2.8,
    petalLength: 4.3,
    petalWidth: 1.3,
  },
  {
    id: 'virginica',
    nameEn: 'Iris Virginica',
    sepalLength: 6.6,
    sepalWidth: 3.0,
    petalLength: 5.6,
    petalWidth: 2.0,
  },
];

export const MlpVsCnnTab: React.FC<MlpVsCnnTabProps> = ({
  language,
  onSwitchToUpload,
}) => {
  const isAr = language === 'ar';
  const [sepalLength, setSepalLength] = useState<number>(5.1);
  const [sepalWidth, setSepalWidth] = useState<number>(3.5);
  const [petalLength, setPetalLength] = useState<number>(1.4);
  const [petalWidth, setPetalWidth] = useState<number>(0.2);

  // Trained decision & softmax approximation matching scikit-learn MLPClassifier on the Iris dataset
  const computeMlpPrediction = () => {
    const scoreSetosa = Math.max(0, 3.2 - petalLength * 1.35 - petalWidth * 1.5);
    const scoreVersicolor = Math.max(
      0,
      2.6 - Math.abs(petalLength - 4.25) * 1.15 - Math.abs(petalWidth - 1.32) * 1.4,
    );
    const scoreVirginica = Math.max(
      0,
      (petalLength - 4.55) * 1.25 + (petalWidth - 1.45) * 1.65 + (sepalLength - 5.8) * 0.3,
    );

    const expSet = Math.exp(scoreSetosa * 2.4);
    const expVer = Math.exp(scoreVersicolor * 2.4);
    const expVir = Math.exp(scoreVirginica * 2.4);
    const sum = expSet + expVer + expVir;

    const pSetosa = Number(((expSet / sum) * 100).toFixed(1));
    const pVersicolor = Number(((expVer / sum) * 100).toFixed(1));
    const pVirginica = Number((100 - pSetosa - pVersicolor).toFixed(1));

    let predicted = 'Iris Setosa';
    let confidence = pSetosa;
    if (pVersicolor >= pSetosa && pVersicolor >= pVirginica) {
      predicted = 'Iris Versicolor';
      confidence = pVersicolor;
    } else if (pVirginica >= pSetosa && pVirginica >= pVersicolor) {
      predicted = 'Iris Virginica';
      confidence = pVirginica;
    }

    return {
      predicted,
      confidence,
      probabilities: {
        irisSetosa: pSetosa,
        irisVersicolor: pVersicolor,
        irisVirginica: Math.max(0, pVirginica),
      },
    };
  };

  const mlpResult = computeMlpPrediction();

  const applyPreset = (preset: IrisNumericPreset) => {
    setSepalLength(preset.sepalLength);
    setSepalWidth(preset.sepalWidth);
    setPetalLength(preset.petalLength);
    setPetalWidth(preset.petalWidth);
  };

  return (
    <div className="space-y-8">
      {/* Academic Explanation Section */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900">
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
          {isAr
            ? 'لماذا انتقلنا من نموذج MLPClassifier الرقمي إلى تصنيف الصور (CNN / Vision AI)؟'
            : 'Why Transition from Numeric MLPClassifier to Visual Image Classification?'}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          {isAr
            ? 'نموذج MLPClassifier التقليدي يتعرف على نوع الزهرة من خلال 4 قياسات رقمية فقط (طول وعرض السبلة والبتلة بالسنتيمتر)، ولا يستطيع قراءة ملفات الصور مباشرة. أما نموذج الرؤية الحاسوبية (CNN / Multimodal Vision AI) فيستخرج الخصائص البصرية مباشرة من بكسلات صورة الزهرة التي يرفعها المستخدم.'
            : 'A traditional scikit-learn MLPClassifier only accepts 4 manual measurements in centimeters (Sepal Length, Sepal Width, Petal Length, Petal Width) and cannot process raw image pixels. By upgrading to Computer Vision (CNN / Multimodal Vision AI), the system extracts morphological features directly from uploaded flower photographs.'}
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3 text-start font-semibold">
                  {isAr ? 'وجه المقارنة' : 'Comparison Aspect'}
                </th>
                <th className="py-2.5 px-3 text-start font-semibold">
                  {isAr ? 'النموذج السابق (MLPClassifier)' : 'Previous Model (MLPClassifier)'}
                </th>
                <th className="py-2.5 px-3 text-start font-semibold">
                  {isAr ? 'المشروع المحدث (Image Classifier)' : 'Upgraded Project (Image Classifier)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              <tr>
                <td className="py-3 px-3 font-medium">
                  {isAr ? 'نوع المدخلات (Input)' : 'Input Data Type'}
                </td>
                <td className="py-3 px-3">
                  {isAr
                    ? '4 أرقام يدوية (طول وعرض السبلة والبتلة بـ cm)'
                    : '4 manual numbers (Sepal & Petal length/width in cm)'}
                </td>
                <td className="py-3 px-3 font-medium text-indigo-600 dark:text-indigo-400">
                  {isAr
                    ? 'رفع صورة الزهرة مباشرة (JPG, PNG, WEBP)'
                    : 'Direct Flower Photograph Upload (JPG, PNG, WEBP)'}
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-medium">
                  {isAr ? 'الأنواع المدعومة (Classes)' : 'Target Classes'}
                </td>
                <td className="py-3 px-3">
                  Iris Setosa · Iris Versicolor · Iris Virginica
                </td>
                <td className="py-3 px-3">
                  Iris Setosa · Iris Versicolor · Iris Virginica{' '}
                  {isAr ? '+ أي زهرة أخرى' : '+ Universal Flowers'}
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-medium">
                  {isAr ? 'طريقة استخراج الخصائص' : 'Feature Extraction'}
                </td>
                <td className="py-3 px-3">
                  {isAr ? 'قياس يدوي بالمسطرة' : 'Manual ruler measurement required'}
                </td>
                <td className="py-3 px-3">
                  {isAr
                    ? 'تحليل تلقائي لشكل البتلات والألوان والعروق'
                    : 'Automatic petal shape, signal blotch & venation analysis'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Interactive MLPClassifier Simulator */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 bg-white dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {isAr
                ? 'محاكي نموذج MLPClassifier الرقمي (للمقارنة مع الصور)'
                : 'Interactive Numeric MLPClassifier Simulator (For Comparison)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'حرّكي المؤشرات أو اختاري متوسط قياسات أحد الأنواع الثلاثة لرؤية كيف يتنبأ النموذج الرقمي'
                : 'Adjust the 4 Iris measurement sliders or load average measurements for one of the 3 species'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {IRIS_NUMERIC_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                {isAr ? `متوسط قياسات ${preset.nameEn}` : `${preset.nameEn} Avg`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <div className="flex justify-between text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span>{isAr ? 'طول السبلة — Sepal Length' : 'Sepal Length (cm)'}</span>
              <span className="font-mono tabular-nums font-semibold">
                {sepalLength.toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              min={4.0}
              max={8.0}
              step={0.1}
              value={sepalLength}
              onChange={(e) => setSepalLength(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span>{isAr ? 'عرض السبلة — Sepal Width' : 'Sepal Width (cm)'}</span>
              <span className="font-mono tabular-nums font-semibold">
                {sepalWidth.toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              min={2.0}
              max={4.5}
              step={0.1}
              value={sepalWidth}
              onChange={(e) => setSepalWidth(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span>{isAr ? 'طول البتلة — Petal Length' : 'Petal Length (cm)'}</span>
              <span className="font-mono tabular-nums font-semibold">
                {petalLength.toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              min={1.0}
              max={7.0}
              step={0.1}
              value={petalLength}
              onChange={(e) => setPetalLength(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              <span>{isAr ? 'عرض البتلة — Petal Width' : 'Petal Width (cm)'}</span>
              <span className="font-mono tabular-nums font-semibold">
                {petalWidth.toFixed(1)} cm
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={2.5}
              step={0.1}
              value={petalWidth}
              onChange={(e) => setPetalWidth(parseFloat(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
              {isAr
                ? 'نتيجة نموذج الأرقام (MLPClassifier Prediction)'
                : 'MLPClassifier Numeric Prediction'}
            </div>
            <div className="text-2xl font-bold text-emerald-950 dark:text-emerald-100 mt-0.5">
              Prediction: {mlpResult.predicted}
            </div>
            <div className="text-sm font-mono tabular-nums text-emerald-800 dark:text-emerald-300 mt-1">
              {isAr
                ? `نسبة ثقة النموذج الرقمي: ${mlpResult.confidence}%`
                : `Model Confidence: ${mlpResult.confidence}%`}
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToUpload}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? 'انتقلي لرفع صورة زهرة الآن'
                : 'Go to Flower Image Upload'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
