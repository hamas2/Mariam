import {
  GoogleGenAI,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';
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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please verify your API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientHighDemandError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|UNAVAILABLE|high demand|overloaded|429|RESOURCE_EXHAUSTED|fetch failed/i.test(
    msg,
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiVisionProvider implements VisionProvider {
  public readonly name = 'gemini';
  public readonly model: string;

  constructor(modelOverride?: string) {
    this.model =
      modelOverride && modelOverride.trim().length > 0
        ? modelOverride.trim()
        : 'gemini-4-hydrogen';
  }

  /**
   * Executes generateContent with automatic exponential backoff retry and
   * seamless fallback between active multimodal models when 503 high-demand spikes occur.
   */
  private async generateWithFallback(
    params: Omit<GenerateContentParameters, 'model'>,
  ): Promise<{ response: GenerateContentResponse; usedModel: string }> {
    const ai = getGeminiClient();
    const candidateModels = Array.from(
      new Set([this.model, 'gemini-3.1-flash-lite', 'gemini-4-hydrogen']),
    );

    let lastError: unknown = null;

    for (const candidateModel of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            ...params,
            model: candidateModel,
          });
          return { response, usedModel: candidateModel };
        } catch (err) {
          lastError = err;
          if (!isTransientHighDemandError(err)) {
            throw err;
          }
          // Wait briefly before retrying or falling back to the alternate model
          await sleep(400 * (attempt + 1));
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('The AI vision service is temporarily busy. Please try again in a moment.');
  }

  public async classifyFlower(params: {
    image: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<FlowerClassificationResult> {
    const systemInstruction = `You are a botanical computer vision specialist trained on the classic 3-class Iris flower dataset (Iris Setosa, Iris Versicolor, Iris Virginica) as well as universal flower and object recognition.
Analyze the uploaded image carefully:
1. Determine if the image shows an Iris flower belonging to one of the 3 target classes:
   - "Iris Setosa" (Bristle-pointed / Arctic Iris): Deep violet-blue or purple drooping sepal falls with a white-veined base lacking a bright yellow beard/crest, and very tiny upright bristle-like inner petals (standards).
   - "Iris Versicolor" (Harlequin Blueflag / Northern Blue Flag): Lavender-to-violet-blue petals with a bold, wide bright yellow signal blotch surrounded by dark purple veins on a white base at the throat of the falls, and well-developed upright inner petals.
   - "Iris Virginica" (Southern Blue Flag): Large soft violet-lavender drooping falls with a narrower, bright golden-yellow pubescent signal crest surrounded by a clean white zone with delicate veining.
2. Output realistic model confidence percentage (0 to 100) and a probability breakdown across "irisSetosa", "irisVersicolor", and "irisVirginica" that sums to 100.
3. If the image is a different flower (e.g., Hibiscus, Rose, Sunflower) or a non-flower object, still provide the closest Iris class distribution for comparison, set isIrisGenus to false, set predictedClass to "Other Flower / Object" (or the closest Iris class if it is an Iris), and clearly identify the true flower/object in detectedCommonName and scientificName.
4. Provide both English and Arabic summaries and visual traits so the student can view the result in either language instantaneously.`;

    const { response, usedModel } = await this.generateWithFallback({
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.image.mimeType,
              data: params.image.data,
            },
          },
          {
            text: 'Classify this flower image with focus on Iris Setosa, Iris Versicolor, and Iris Virginica. Return structured JSON.',
          },
        ],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isFlower: { type: Type.BOOLEAN },
            isIrisGenus: { type: Type.BOOLEAN },
            predictedClass: {
              type: Type.STRING,
              description:
                'Must be exactly one of: "Iris Setosa", "Iris Versicolor", "Iris Virginica", or "Other Flower / Object"',
            },
            detectedCommonName: { type: Type.STRING },
            scientificName: { type: Type.STRING },
            confidencePercentage: {
              type: Type.NUMBER,
              description: 'Confidence score between 0 and 100, e.g. 95.4',
            },
            irisProbabilities: {
              type: Type.OBJECT,
              properties: {
                irisSetosa: { type: Type.NUMBER },
                irisVersicolor: { type: Type.NUMBER },
                irisVirginica: { type: Type.NUMBER },
              },
              required: ['irisSetosa', 'irisVersicolor', 'irisVirginica'],
            },
            summaryEn: { type: Type.STRING },
            summaryAr: { type: Type.STRING },
            visualTraitsEn: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            visualTraitsAr: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            estimatedMorphology: {
              type: Type.OBJECT,
              properties: {
                sepalCharacteristics: { type: Type.STRING },
                petalCharacteristics: { type: Type.STRING },
                signalPatchPattern: { type: Type.STRING },
                dominantColors: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'sepalCharacteristics',
                'petalCharacteristics',
                'signalPatchPattern',
                'dominantColors',
              ],
            },
            followUpSuggestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'isFlower',
            'isIrisGenus',
            'predictedClass',
            'detectedCommonName',
            'scientificName',
            'confidencePercentage',
            'irisProbabilities',
            'summaryEn',
            'summaryAr',
            'visualTraitsEn',
            'visualTraitsAr',
            'estimatedMorphology',
            'followUpSuggestions',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());

    const validClasses = new Set([
      'Iris Setosa',
      'Iris Versicolor',
      'Iris Virginica',
      'Other Flower / Object',
    ]);
    const normalizedClass = validClasses.has(parsed.predictedClass)
      ? parsed.predictedClass
      : 'Iris Setosa';

    return {
      isFlower: Boolean(parsed.isFlower ?? true),
      isIrisGenus: Boolean(parsed.isIrisGenus ?? true),
      predictedClass: normalizedClass,
      detectedCommonName: parsed.detectedCommonName || normalizedClass,
      scientificName: parsed.scientificName || normalizedClass,
      confidencePercentage: Number(
        Math.min(99.9, Math.max(1, Number(parsed.confidencePercentage || 94.5))).toFixed(1),
      ),
      irisProbabilities: {
        irisSetosa: Number((parsed.irisProbabilities?.irisSetosa ?? 33.3).toFixed(1)),
        irisVersicolor: Number((parsed.irisProbabilities?.irisVersicolor ?? 33.3).toFixed(1)),
        irisVirginica: Number((parsed.irisProbabilities?.irisVirginica ?? 33.4).toFixed(1)),
      },
      summaryEn:
        parsed.summaryEn ||
        'Identified based on petal and sepal morphology and color patterning.',
      summaryAr:
        parsed.summaryAr ||
        'تم التعرف على الزهرة بناءً على شكل البتلات والسبلات ونمط الألوان المرئي.',
      visualTraitsEn: Array.isArray(parsed.visualTraitsEn) ? parsed.visualTraitsEn : [],
      visualTraitsAr: Array.isArray(parsed.visualTraitsAr) ? parsed.visualTraitsAr : [],
      estimatedMorphology: {
        sepalCharacteristics:
          parsed.estimatedMorphology?.sepalCharacteristics || 'Drooping outer falls visible',
        petalCharacteristics:
          parsed.estimatedMorphology?.petalCharacteristics || 'Upright inner standards visible',
        signalPatchPattern:
          parsed.estimatedMorphology?.signalPatchPattern || 'Characteristic throat veining',
        dominantColors: Array.isArray(parsed.estimatedMorphology?.dominantColors)
          ? parsed.estimatedMorphology.dominantColors
          : ['Violet', 'Blue', 'White'],
      },
      followUpSuggestions: Array.isArray(parsed.followUpSuggestions)
        ? parsed.followUpSuggestions
        : [],
      provider: this.name,
      model: usedModel,
      analyzedAt: new Date().toISOString(),
    };
  }

  public async analyzeImages(params: {
    images: EncodedImagePayload[];
    language: SupportedLanguage;
    focusMode: AnalysisFocusMode;
  }): Promise<ImageAnalysisResult> {
    const langLabel =
      params.language === 'ar'
        ? 'Arabic (العربية الفصحى الواضحة)'
        : 'English';

    const focusDirective: Record<AnalysisFocusMode, string> = {
      comprehensive:
        'Provide a comprehensive, general-purpose visual understanding covering identification, detailed visual characteristics, objects, text (OCR), context, facts, and honest limitations.',
      ocr: 'Focus heavily on extracting all visible printed or handwritten text accurately while also identifying the document/object and its visual context.',
      detailed_description:
        'Provide an in-depth visual and compositional description covering lighting, textures, colors, spatial relationships, and subject details.',
      complex_scene:
        'Deconstruct the complex scene systematically, cataloging all foreground, midground, and background objects and how they interact.',
    };

    const systemInstruction = `You are Vision AI, an advanced universal multimodal image recognition and visual understanding system.
Respond entirely in ${langLabel}.
${focusDirective[params.focusMode]}
CRITICAL RULES:
- Never pretend to be a limited classifier. Identify any subject (flowers, animals, cars, electronics, food, architecture, documents, medical/scientific visuals, unknown items).
- Be honest about uncertainty. If a specific brand, model, or species cannot be confirmed with certainty from visual evidence alone, explain what is visible and state the limitation clearly.
- Include specializedDetails ONLY when relevant to the subject (e.g., botanical taxonomy for flowers/plants, zoological details for animals, manufacturer/generation for vehicles, ingredients/preparation for food, specifications for products).`;

    const imageParts = params.images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    }));

    const { response, usedModel } = await this.generateWithFallback({
      contents: {
        parts: [
          ...imageParts,
          {
            text: `Analyze ${params.images.length > 1 ? 'these uploaded images' : 'this uploaded image'} and return the complete structured JSON analysis in ${langLabel}.`,
          },
        ],
      },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mainIdentification: { type: Type.STRING },
            detailedDescription: { type: Type.STRING },
            category: { type: Type.STRING },
            specificIdentification: { type: Type.STRING },
            certaintyLevel: {
              type: Type.STRING,
              description: 'Must be "high", "moderate", or "limited"',
            },
            certaintyExplanation: { type: Type.STRING },
            visualCharacteristics: {
              type: Type.OBJECT,
              properties: {
                colors: { type: Type.ARRAY, items: { type: Type.STRING } },
                shapesAndStructure: { type: Type.STRING },
                texturesAndMaterials: { type: Type.STRING },
                distinctiveFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'colors',
                'shapesAndStructure',
                'texturesAndMaterials',
                'distinctiveFeatures',
              ],
            },
            additionalObjects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  details: { type: Type.STRING },
                  positionOrRole: { type: Type.STRING },
                },
                required: ['name', 'details', 'positionOrRole'],
              },
            },
            visibleText: { type: Type.STRING },
            visibleTextNotes: { type: Type.STRING },
            context: { type: Type.STRING },
            interestingFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            specializedDetails: {
              type: Type.OBJECT,
              properties: {
                domainTitle: { type: Type.STRING },
                fields: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      label: { type: Type.STRING },
                      value: { type: Type.STRING },
                    },
                    required: ['label', 'value'],
                  },
                },
              },
              required: ['domainTitle', 'fields'],
            },
            suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'mainIdentification',
            'detailedDescription',
            'category',
            'specificIdentification',
            'certaintyLevel',
            'certaintyExplanation',
            'visualCharacteristics',
            'additionalObjects',
            'visibleText',
            'visibleTextNotes',
            'context',
            'interestingFacts',
            'limitations',
            'suggestedQuestions',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const cert =
      parsed.certaintyLevel === 'high' ||
      parsed.certaintyLevel === 'moderate' ||
      parsed.certaintyLevel === 'limited'
        ? parsed.certaintyLevel
        : 'high';

    return {
      mainIdentification: parsed.mainIdentification || 'Visual Subject',
      detailedDescription: parsed.detailedDescription || '',
      category: parsed.category || 'General',
      specificIdentification: parsed.specificIdentification || '',
      certaintyLevel: cert,
      certaintyExplanation: parsed.certaintyExplanation || '',
      visualCharacteristics: {
        colors: Array.isArray(parsed.visualCharacteristics?.colors)
          ? parsed.visualCharacteristics.colors
          : [],
        shapesAndStructure: parsed.visualCharacteristics?.shapesAndStructure || '',
        texturesAndMaterials: parsed.visualCharacteristics?.texturesAndMaterials || '',
        distinctiveFeatures: Array.isArray(
          parsed.visualCharacteristics?.distinctiveFeatures,
        )
          ? parsed.visualCharacteristics.distinctiveFeatures
          : [],
      },
      additionalObjects: Array.isArray(parsed.additionalObjects)
        ? parsed.additionalObjects
        : [],
      visibleText: parsed.visibleText || '',
      visibleTextNotes: parsed.visibleTextNotes || '',
      context: parsed.context || '',
      interestingFacts: Array.isArray(parsed.interestingFacts)
        ? parsed.interestingFacts
        : [],
      limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
      specializedDetails:
        parsed.specializedDetails &&
        Array.isArray(parsed.specializedDetails.fields) &&
        parsed.specializedDetails.fields.length > 0
          ? parsed.specializedDetails
          : null,
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
        ? parsed.suggestedQuestions
        : [],
      language: params.language,
      provider: this.name,
      model: usedModel,
      analyzedAt: new Date().toISOString(),
      imageCount: params.images.length,
    };
  }

  public async compareImages(params: {
    imageA: EncodedImagePayload;
    imageB: EncodedImagePayload;
    language: SupportedLanguage;
  }): Promise<ImageComparisonResult> {
    const langLabel = params.language === 'ar' ? 'Arabic (العربية)' : 'English';

    const { response, usedModel } = await this.generateWithFallback({
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.imageA.mimeType,
              data: params.imageA.data,
            },
          },
          {
            inlineData: {
              mimeType: params.imageB.mimeType,
              data: params.imageB.data,
            },
          },
          {
            text: `Compare Image A (first image) and Image B (second image) in detail. Respond in ${langLabel}.`,
          },
        ],
      },
      config: {
        systemInstruction: `You are Vision AI comparing two images side-by-side. Identify both subjects, highlight key similarities, detail specific visual differences across multiple aspects, and note any limitations. Respond in ${langLabel}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            imageAOverview: { type: Type.STRING },
            imageBOverview: { type: Type.STRING },
            similarities: { type: Type.ARRAY, items: { type: Type.STRING } },
            differences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  aspect: { type: Type.STRING },
                  imageA: { type: Type.STRING },
                  imageB: { type: Type.STRING },
                  significance: { type: Type.STRING },
                },
                required: ['aspect', 'imageA', 'imageB', 'significance'],
              },
            },
            contextualVerdict: { type: Type.STRING },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'summary',
            'imageAOverview',
            'imageBOverview',
            'similarities',
            'differences',
            'contextualVerdict',
            'limitations',
            'suggestedQuestions',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      summary: parsed.summary || '',
      imageAOverview: parsed.imageAOverview || '',
      imageBOverview: parsed.imageBOverview || '',
      similarities: Array.isArray(parsed.similarities) ? parsed.similarities : [],
      differences: Array.isArray(parsed.differences) ? parsed.differences : [],
      contextualVerdict: parsed.contextualVerdict || '',
      limitations: Array.isArray(parsed.limitations) ? parsed.limitations : [],
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
        ? parsed.suggestedQuestions
        : [],
      language: params.language,
      provider: this.name,
      model: usedModel,
      analyzedAt: new Date().toISOString(),
    };
  }

  public async chatAboutImages(params: ChatRequestBody): Promise<ChatResponseBody> {
    const langLabel = params.language === 'ar' ? 'Arabic (العربية)' : 'English';

    const imageParts = params.images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.data,
      },
    }));

    const historyTranscript = (params.history || [])
      .slice(-8)
      .map((turn) => `${turn.role === 'user' ? 'User' : 'Assistant'}: ${turn.content}`)
      .join('\n');

    const promptText = [
      params.analysisContext ? `Prior Analysis Summary:\n${params.analysisContext}` : '',
      historyTranscript ? `Conversation History:\n${historyTranscript}` : '',
      `User Question: ${params.question}`,
      `Answer directly in ${langLabel} based on the uploaded image(s), distinguishing visible facts from reasonable botanical or general inferences.`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const { response, usedModel } = await this.generateWithFallback({
      contents: {
        parts: [...imageParts, { text: promptText }],
      },
      config: {
        systemInstruction: `You are an expert visual and botanical AI assistant answering follow-up questions about the user's uploaded image(s). Always ground your answers in the actual visual evidence shown in the image and respond in ${langLabel}.`,
      },
    });

    return {
      answer:
        response.text?.trim() ||
        (params.language === 'ar'
          ? 'لم أتمكن من استخراج إجابة إضافية من الصورة.'
          : 'Unable to determine additional details from the image.'),
      provider: this.name,
      model: usedModel,
    };
  }
}
