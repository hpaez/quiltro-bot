import { getModerationStore } from '../database';
import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import { askGemini } from '../integrations/gemini';

/** Longest question. */
export const MAX_QUESTION = 1000;
/** Time a person must wait between two questions. */
export const COOLDOWN_MS = 10_000;
/** Longest answer shown, so the message fits in Discord. */
export const MAX_ANSWER = 1700;

/** When each person asked last, to make them wait between questions. */
const lastQuestion = new Map<string, number>();

/** Forgets who asked lately (for the tests). */
export function clearCooldowns(): void {
  lastQuestion.clear();
}

/**
 * Answers a question with the AI, within the limits of the person.
 *
 * @param request - Who asks, what, and the current moment.
 * @returns The answer and how many questions the person has asked today.
 * @throws {UserError} When the AI is not set up, the question is empty or long, the person asks too fast or ran out of questions for today, or Google refuses.
 * @throws {UpstreamError} When the API fails.
 */
export async function askAi(request: {
  userId: string;
  question: string;
  now: number;
}): Promise<{ answer: string; used: number; limit: number }> {
  if (!config.GEMINI_API_KEY) {
    throw new UserError(
      '🤖 La IA no está activada: el dueño del bot debe poner GEMINI_API_KEY (gratis en Google AI Studio).',
    );
  }

  const question = request.question.trim();
  if (!question) throw new UserError('✏️ Escribe tu pregunta.');
  if (question.length > MAX_QUESTION) {
    throw new UserError(
      `✏️ La pregunta es muy larga: máximo ${MAX_QUESTION} caracteres.`,
    );
  }

  const last = lastQuestion.get(request.userId);
  if (last !== undefined && request.now - last < COOLDOWN_MS) {
    const seconds = Math.ceil((COOLDOWN_MS - (request.now - last)) / 1000);
    throw new UserError(`⏳ Espera ${seconds} s antes de preguntar otra vez.`);
  }

  const limit = config.AI_DAILY_LIMIT;
  const day = new Date(request.now).toISOString().slice(0, 10);
  const store = getModerationStore();
  if (store.aiUsesOf(request.userId, day) >= limit) {
    throw new UserError(
      `🌙 Llegaste a tus ${limit} preguntas de hoy. Se reinician a medianoche (UTC).`,
    );
  }

  // Marked before the call, so two questions sent together count as one wait.
  for (const [user, at] of lastQuestion) {
    if (request.now - at >= COOLDOWN_MS) lastQuestion.delete(user);
  }
  lastQuestion.set(request.userId, request.now);

  const answer = await askGemini(question);
  const used = store.addAiUse(request.userId, day);

  return {
    answer:
      answer.length > MAX_ANSWER
        ? `${answer.slice(0, MAX_ANSWER - 1).trimEnd()}…`
        : answer,
    used,
    limit,
  };
}
