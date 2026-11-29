import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';

function createTaggedError(message, code, statusCode) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const generateJSON = async (systemPrompt, userPrompt) => {
  if (!env.GEMINI_API_KEY) {
    throw createTaggedError(
      'AI blueprint generation is unavailable until GEMINI_API_KEY is configured on the backend.',
      'AI_NOT_CONFIGURED',
      503
    );
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const combinedPrompt = systemPrompt + '\n\n' + userPrompt;
  const timeoutMs = env.AI_TIMEOUT_MS;

  let timer;
  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents: [
          {
            role: 'user',
            parts: [{ text: combinedPrompt }]
          }
        ],
        config: {
          responseMimeType: 'application/json'
        }
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(createTaggedError(`AI request timed out after ${timeoutMs}ms.`, 'AI_TIMEOUT', 504));
        }, timeoutMs);
      })
    ]);

    const responseText = response?.text ?? '';
    const cleanJSON = responseText
      .replace(/^```json\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    try {
      return JSON.parse(cleanJSON);
    } catch {
      throw createTaggedError(
        'The AI model returned an unparsable or incomplete response. Please try again.',
        'AI_PARSING_ERROR',
        502
      );
    }
  } catch (error) {
    if (error?.code === 'AI_TIMEOUT' || error?.code === 'AI_PARSING_ERROR' || error?.code === 'AI_NOT_CONFIGURED') {
      throw error;
    }
    throw createTaggedError(
      error?.message || 'Failed to generate AI blueprint.',
      'AI_PROVIDER_ERROR',
      502
    );
  } finally {
    clearTimeout(timer);
  }
};
