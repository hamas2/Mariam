export type SupportedLanguage = 'ar' | 'en';

export type AnalysisFocusMode =
  | 'comprehensive'
  | 'ocr'
  | 'detailed_description'
  | 'complex_scene';

export type CertaintyLevel = 'high' | 'moderate' | 'limited';

export type IrisSpeciesClass =
  | 'Iris Setosa'
  | 'Iris Versicolor'
  | 'Iris Virginica'
  | 'Other Flower / Object';

export interface EncodedImagePayload {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // raw base64 without data URL prefix
  name?: string;
}

export interface IrisClassProbabilities {
  irisSetosa: number; // 0 - 100
  irisVersicolor: number; // 0 - 100
  irisVirginica: number; // 0 - 100
}

export interface FlowerClassificationResult {
  isFlower: boolean;
  isIrisGenus: boolean;
  predictedClass: IrisSpeciesClass;
  detectedCommonName: string;
  scientificName: string;
  confidencePercentage: number; // e.g., 95.4
  irisProbabilities: IrisClassProbabilities;
  summaryEn: string;
  summaryAr: string;
  visualTraitsEn: string[];
  visualTraitsAr: string[];
  estimatedMorphology: {
    sepalCharacteristics: string;
    petalCharacteristics: string;
    signalPatchPattern: string;
    dominantColors: string[];
  };
  followUpSuggestions: string[];
  provider: string;
  model: string;
  analyzedAt: string;
}

export interface IdentifiedObjectItem {
  name: string;
  details: string;
  positionOrRole: string;
}

export interface SpecializedFieldItem {
  label: string;
  value: string;
}

export interface SpecializedDetails {
  domainTitle: string;
  fields: SpecializedFieldItem[];
}

export interface VisualCharacteristics {
  colors: string[];
  shapesAndStructure: string;
  texturesAndMaterials: string;
  distinctiveFeatures: string[];
}

export interface ImageAnalysisResult {
  mainIdentification: string;
  detailedDescription: string;
  category: string;
  specificIdentification: string;
  certaintyLevel: CertaintyLevel;
  certaintyExplanation: string;
  visualCharacteristics: VisualCharacteristics;
  additionalObjects: IdentifiedObjectItem[];
  visibleText: string;
  visibleTextNotes: string;
  context: string;
  interestingFacts: string[];
  limitations: string[];
  specializedDetails: SpecializedDetails | null;
  suggestedQuestions: string[];
  language: SupportedLanguage;
  provider: string;
  model: string;
  analyzedAt: string;
  imageCount: number;
}

export interface ComparisonDifferenceItem {
  aspect: string;
  imageA: string;
  imageB: string;
  significance: string;
}

export interface ImageComparisonResult {
  summary: string;
  imageAOverview: string;
  imageBOverview: string;
  similarities: string[];
  differences: ComparisonDifferenceItem[];
  contextualVerdict: string;
  limitations: string[];
  suggestedQuestions: string[];
  language: SupportedLanguage;
  provider: string;
  model: string;
  analyzedAt: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatRequestBody {
  images: EncodedImagePayload[];
  language: SupportedLanguage;
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  analysisContext?: string;
}

export interface ChatResponseBody {
  answer: string;
  provider: string;
  model: string;
}

export interface VisionProvider {
  readonly name: string;
  readonly model: string;
  classifyFlower(params: {
    image: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<FlowerClassificationResult>;
  analyzeImages(params: {
    images: EncodedImagePayload[];
    language: SupportedLanguage;
    focusMode: AnalysisFocusMode;
  }): Promise<ImageAnalysisResult>;
  compareImages(params: {
    imageA: EncodedImagePayload;
    imageB: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<ImageComparisonResult>;
  chatAboutImages(params: ChatRequestBody): Promise<ChatResponseBody>;
}
