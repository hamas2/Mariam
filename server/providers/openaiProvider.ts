import OpenAI from 'openai';
import type {
  AnalysisFocusMode,
  ChatRequestBody,
  ChatResponseBody,
  EncodedImagePayload,
  FlowerClassificationResult,
  ImageAnalysisResult,
  ImageComparisonResult,
  SupportedLanguage,
  VisionProvider,
} from '../../shared/types.ts';

function getOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured in environment variables.');
  }
  return new OpenAI({ apiKey });
}

export class OpenAIVisionProvider implements VisionProvider {
  public readonly name = 'openai';
  public readonly model: string;

  constructor(modelOverride?: string) {
    this.model =
      modelOverride && modelOverride.trim().length > 0
        ? modelOverride.trim()
        : 'gpt-4.1-mini';
  }

  public async classifyFlower(params: {
    image: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<FlowerClassificationResult> {
    const client = getOpenAIClient();
    const dataUrl = `data:${params.image.mimeType};base64,${params.image.data}`;

    const response = await client.responses.create({
      model: this.model,
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: `Classify this flower image focusing on Iris Setosa, Iris Versicolor, and Iris Virginica. Return a pure JSON object with fields: isFlower (boolean), isIrisGenus (boolean), predictedClass ("Iris Setosa" | "Iris Versicolor" | "Iris Virginica" | "Other Flower / Object"), detectedCommonName, scientificName, confidencePercentage (number 0-100), irisProbabilities ({ irisSetosa, irisVersicolor, irisVirginica }), summaryEn, summaryAr, visualTraitsEn (string[]), visualTraitsAr (string[]), estimatedMorphology ({ sepalCharacteristics, petalCharacteristics, signalPatchPattern, dominantColors }), followUpSuggestions (string[]).`,
            },
            {
              type: 'input_image',
              image_url: dataUrl,
              detail: 'high',
            },
          ],
        },
      ],
    });

    const rawText = (response.output_text || '{}')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(rawText);

    return {
      isFlower: Boolean(parsed.isFlower ?? true),
      isIrisGenus: Boolean(parsed.isIrisGenus ?? true),
      predictedClass: parsed.predictedClass || 'Iris Setosa',
      detectedCommonName: parsed.detectedCommonName || 'Iris',
      scientificName: parsed.scientificName || 'Iris',
      confidencePercentage: Number(parsed.confidencePercentage || 94.0),
      irisProbabilities: {
        irisSetosa: Number(parsed.irisProbabilities?.irisSetosa ?? 33.3),
        irisVersicolor: Number(parsed.irisProbabilities?.irisVersicolor ?? 33.3),
        irisVirginica: Number(parsed.irisProbabilities?.irisVirginica ?? 33.4),
      },
      summaryEn: parsed.summaryEn || '',
      summaryAr: parsed.summaryAr || '',
      visualTraitsEn: Array.isArray(parsed.visualTraitsEn) ? parsed.visualTraitsEn : [],
      visualTraitsAr: Array.isArray(parsed.visualTraitsAr) ? parsed.visualTraitsAr : [],
      estimatedMorphology: {
        sepalCharacteristics: parsed.estimatedMorphology?.sepalCharacteristics || '',
        petalCharacteristics: parsed.estimatedMorphology?.petalCharacteristics || '',
        signalPatchPattern: parsed.estimatedMorphology?.signalPatchPattern || '',
        dominantColors: Array.isArray(parsed.estimatedMorphology?.dominantColors)
          ? parsed.estimatedMorphology.dominantColors
          : [],
      },
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions
        : [],
      provider: this.name,
      model: this.model,
      analyzedAt: new Date().toISOString(),
    };
  }

  public async analyzeImages(params: {
    images: EncodedImagePayload[];
    language: SupportedLanguage;
    focusMode: AnalysisFocusMode;
  }): Promise<ImageAnalysisResult> {
    const client = getOpenAIClient();
    const langLabel = params.language === 'ar' ? 'Arabic' : 'English';

    const contentParts: Array<
      | { type: 'input_text'; text: string }
      | { type: 'input_image'; image_url: string; detail: 'high' }
    > = [
      {
        type: 'input_text',
        text: `Analyze the uploaded image(s) (focus: ${params.focusMode}) and respond in ${langLabel} as a valid JSON object matching ImageAnalysisResult: { mainIdentification, detailedDescription, category, specificIdentification, certaintyLevel ("high"|"moderate"|"limited"), certaintyExplanation, visualCharacteristics: { colors, shapesAndStructure, texturesAndMaterials, distinctiveFeatures }, additionalObjects: [{ name, details, positionOrRole }], visibleText, visibleTextNotes, context, interestingFacts, limitations, specializedDetails: { domainTitle, fields: [{ label, value }] }, suggestedQuestions }.`,
      },
      ...params.images.map((img) => ({
        type: 'input_image' as const,
        image_url: `data:${img.mimeType};base64,${img.data}`,
        detail: 'high' as const,
      })),
    ];

    const response = await client.responses.create({
      model: this.model,
      input: [{ role: 'user', content: contentParts }],
    });

    const rawText = (response.output_text || '{}')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(rawText);

    return {
      mainIdentification: parsed.mainIdentification || 'Identified Subject',
      detailedDescription: parsed.detailedDescription || '',
      category: parsed.category || 'General',
      specificIdentification: parsed.specificIdentification || '',
      certaintyLevel: parsed.certaintyLevel || 'high',
      certaintyExplanation: parsed.certaintyExplanation || '',
      visualCharacteristics: {
        colors: parsed.visualCharacteristics?.colors || [],
        shapesAndStructure: parsed.visualCharacteristics?.shapesAndStructure || '',
        texturesAndMaterials: parsed.visualCharacteristics?.texturesAndMaterials || '',
        distinctiveFeatures: parsed.visualCharacteristics?.distinctiveFeatures || [],
      },
      additionalObjects: parsed.additionalObjects || [],
      visibleText: parsed.visibleText || '',
      visibleTextNotes: parsed.visibleTextNotes || '',
      context: parsed.context || '',
      interestingFacts: parsed.interestingFacts || [],
      limitations: parsed.limitations || [],
      specializedDetails: parsed.specializedDetails || null,
      suggestedQuestions: parsed.suggestedQuestions || [],
      language: params.language,
      provider: this.name,
      model: this.model,
      analyzedAt: new Date().toISOString(),
      imageCount: params.images.length,
    };
  }

  public async compareImages(params: {
    imageA: EncodedImagePayload;
    imageB: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<ImageComparisonResult> {
    const client = getOpenAIClient();
    const langLabel = params.language === 'ar' ? 'Arabic' : 'English';

    const response = await client.responses.create({
      model: this.model,
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: `Compare Image A and Image B in ${langLabel}. Return pure JSON with keys: summary, imageAOverview, imageBOverview, similarities (string[]), differences ([{ aspect, imageA, imageB, significance }]), contextualVerdict, limitations (string[]), suggestedQuestions (string[]).`,
            },
            {
              type: 'input_image',
              image_url: `data:${params.imageA.mimeType};base64,${params.imageA.data}`,
              detail: 'high',
            },
            {
              type: 'input_image',
              image_url: `data:${params.imageB.mimeType};base64,${params.imageB.data}`,
              detail: 'high',
            },
          ],
        },
      ],
    });

    const rawText = (response.output_text || '{}')
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(rawText);

    return {
      summary: parsed.summary || '',
      imageAOverview: parsed.imageAOverview || '',
      imageBOverview: parsed.imageBOverview || '',
      similarities: parsed.similarities || [],
      differences: parsed.differences || [],
      contextualVerdict: parsed.contextualVerdict || '',
      limitations: parsed.limitations || [],
      suggestedQuestions: parsed.suggestedQuestions || [],
      language: params.language,
      provider: this.name,
      model: this.model,
      analyzedAt: new Date().toISOString(),
    };
  }

  public async chatAboutImages(params: ChatRequestBody): Promise<ChatResponseBody> {
    const client = getOpenAIClient();
    const langLabel = params.language === 'ar' ? 'Arabic' : 'English';

    const response = await client.responses.create({
      model: this.model,
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: `Answer the user's question in ${langLabel} based on the uploaded image(s).\nPrior context: ${params.analysisContext || ''}\nQuestion: ${params.question}`,
            },
            ...params.images.map((img) => ({
              type: 'input_image' as const,
              image_url: `data:${img.mimeType};base64,${img.data}`,
              detail: 'high' as const,
            })),
          ],
        },
      ],
    });

    return {
      answer: response.output_text || '',
      provider: this.name,
      model: this.model,
    };
  }
}
