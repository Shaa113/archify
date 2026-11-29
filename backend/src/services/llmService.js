/**
 * llmService.js
 *
 * An isolated SDK wrapper for the AI Provider (Gemini).
 * This abstracts away the provider-specific code from our application logic.
 */

import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

// Initialize the Gemini client once at module load.
// The `env` import guarantees GEMINI_API_KEY is validated before this runs.
const ai = new GoogleGenAI({
  apiKey: env.GEMINI_API_KEY
});

export const generateJSON = async (systemPrompt, userPrompt) => {
  try {
    // Combine system + user prompt into a single user turn.
    // (Gemini's generateContent API does not have a separate system role in the same way as OpenAI's Chat API.)
    const combinedPrompt = systemPrompt + '\n\n' + userPrompt;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          role: 'user',
          parts: [{ text: combinedPrompt }]
        }
      ],
      config: {
        // Ask Gemini to enforce JSON-only output.
        responseMimeType: 'application/json',
      }
    });

    const responseText = response.text;

    // Strip markdown code fences if the model ignores the MIME instruction.
    // The regex matches an optional ```json header and trailing ``` footer.
    const cleanJSON = responseText
      .replace(/^```json\s*/i, '')
      .replace(/\s*```$/i, '');

    // Parse and return — if this throws, the outer catch handles it.
    const parsedData = JSON.parse(cleanJSON);
    return parsedData;

  } catch (error) {
    console.error('LLM Generation Error:', error);
    throw new Error('Failed to generate or parse AI response');
  }
};
