import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import { HttpError } from '../helper/http';
import { dig, isRecord, stringOf } from '../helper/guards';
import { callUpstream } from '../helper/upstream';

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30_000;
/** Limits the cost of each answer, and keeps it inside a Discord message. */
const MAX_OUTPUT_TOKENS = 600;
/** What the model is told about its job, before every question. */
const SYSTEM_PROMPT =
  'Eres Jarvis, un bot de Discord. Responde en español, de forma clara y breve (máximo unos 1200 caracteres). ' +
  'No menciones a nadie con @ y no uses encabezados largos. Si no sabes algo, dilo.';

/**
 * Asks the Gemini API a question.
 *
 * @param question - What the person asked.
 * @returns The answer, as text.
 * @throws {UserError} When Google is busy (free limit) or refuses to answer that.
 * @throws {UpstreamError} When the API fails.
 */
export async function askGemini(question: string): Promise<string> {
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
            // The key goes in a header, so it never ends up in a URL or a log.
            'x-goog-api-key': config.GEMINI_API_KEY ?? '',
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: question }] }],
            generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (response.status === 429) return undefined;
      if (!response.ok) throw new HttpError(response.status);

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
  if (text) return text;

  // No text: Google blocked it (`promptFeedback`) or stopped it (`finishReason`).
  throw new UserError('🙈 No puedo responder eso.');
}
