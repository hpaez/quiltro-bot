import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import { HttpError } from '../helper/http';
import { dig, isRecord, stringOf } from '../helper/guards';
import { callUpstream } from '../helper/upstream';
import type { GeminiAnswer, GeminiThinkingConfig } from './types/gemini.types';
import { GeminiThinkingLevel } from './types/gemini.types';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30_000;
const MAX_OUTPUT_TOKENS = 4096;
const TOKEN_LIMIT_REACHED = 'MAX_TOKENS';
const THINKING_BUDGET_MODEL = 'gemini-2.5';
const NO_THINKING_MODEL = /^gemini-(?:1|2\.0)/;
const SYSTEM_PROMPT =
  'Eres Jarvis, un bot de Discord. Responde en español, de forma clara y breve (máximo unos 2500 caracteres). ' +
  'Puedes usar negritas, listas y bloques de código de Markdown, pero no encabezados ni tablas. ' +
  'No menciones a nadie con @. Si no sabes algo, dilo.';

/**
 * Chooses how much the model thinks before it answers. Thinking tokens count
 * against the output limit, so too much thinking cuts the answer short.
 *
 * @param model - Name of the model (`gemini-flash-latest`, `gemini-2.5-flash`...).
 * @returns The thinking settings, or `undefined` for models that do not think.
 */
export function thinkingConfigFor(
  model: string,
): GeminiThinkingConfig | undefined {
  if (NO_THINKING_MODEL.test(model)) {
    return undefined;
  }
  if (model.startsWith(THINKING_BUDGET_MODEL)) {
    return { thinkingBudget: 0 };
  }
  return { thinkingLevel: GeminiThinkingLevel.Low };
}

/**
 * Asks the Gemini API a question.
 *
 * @param question - What the person asked.
 * @returns The answer, and whether it was cut by the token limit.
 * @throws {UserError} When Google is busy (free limit) or refuses to answer that.
 * @throws {UpstreamError} When the API fails.
 */
export async function askGemini(question: string): Promise<GeminiAnswer> {
  const reply = await callUpstream(
    'Gemini',
    '🛠️ La IA no me respondió. Prueba de nuevo en unos minutos.',
    async () => {
      const response = await fetch(
        `${API_URL}/${encodeURIComponent(config.GEMINI_MODEL)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-goog-api-key': config.GEMINI_API_KEY ?? '',
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: question }] }],
            generationConfig: {
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              thinkingConfig: thinkingConfigFor(config.GEMINI_MODEL),
            },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (response.status === 429) {
        return undefined;
      }
      if (!response.ok) {
        throw new HttpError(response.status);
      }

      return await response.json();
    },
  );
  if (reply === undefined) {
    throw new UserError(
      '⏳ La IA está ocupada (límite gratuito de Google). Prueba de nuevo en un rato.',
    );
  }

  const parts = dig(reply, 'candidates', '0', 'content', 'parts');
  const text = Array.isArray(parts)
    ? parts
        .filter(isRecord)
        .map(part => stringOf(part.text) ?? '')
        .join('')
        .trim()
    : '';
  if (text) {
    return {
      text,
      truncated:
        dig(reply, 'candidates', '0', 'finishReason') === TOKEN_LIMIT_REACHED,
    };
  }

  throw new UserError('🙈 No puedo responder eso.');
}
