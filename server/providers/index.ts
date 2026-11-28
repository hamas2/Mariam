import type { VisionProvider } from '../../shared/types.ts';
import { GeminiVisionProvider } from './geminiProvider.ts';
import { OpenAIVisionProvider } from './openaiProvider.ts';

export function getActiveVisionProvider(): VisionProvider {
  const requestedProvider = (process.env.AI_PROVIDER || '').toLowerCase().trim();
  const visionModel = (process.env.VISION_MODEL || '').trim();

  if (requestedProvider === 'openai' && process.env.OPENAI_API_KEY) {
    return new OpenAIVisionProvider(visionModel || 'gpt-4.1-mini');
  }

  return new GeminiVisionProvider(visionModel || 'gemini-4-hydrogen');
}
