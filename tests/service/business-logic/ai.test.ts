import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  askAi,
  clearCooldowns,
  COOLDOWN_MS,
  MAX_ANSWER,
  MAX_QUESTION,
} from '../../../service/business-logic/ai';
import { config } from '../../../service/helper/config';
import { UpstreamError, UserError } from '../../../service/helper/errors';
import { askGemini } from '../../../service/integrations/gemini';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/integrations/gemini');

const NOW = Date.parse('2026-11-09T12:00:00Z');
const original = { key: config.GEMINI_API_KEY, limit: config.AI_DAILY_LIMIT };

beforeEach(() => {
  useMemoryStores();
  clearCooldowns();
  config.GEMINI_API_KEY = 'key';
  config.AI_DAILY_LIMIT = 3;
  vi.mocked(askGemini).mockResolvedValue({
    text: 'Una respuesta',
    truncated: false,
  });
});

afterEach(() => {
  closeMemoryStores();
  config.GEMINI_API_KEY = original.key;
  config.AI_DAILY_LIMIT = original.limit;
});

const ask = (overrides: Partial<Parameters<typeof askAi>[0]> = {}) =>
  askAi({
    userId: 'ana',
    question: '¿Qué es un byte?',
    now: NOW,
    ...overrides,
  });

describe('askAi', () => {
  it('[ERROR] explains that the AI is not set up when there is no key', async () => {
    config.GEMINI_API_KEY = undefined;

    await expect(ask()).rejects.toThrow('GEMINI_API_KEY');
    expect(askGemini).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses an empty question', async () => {
    await expect(ask({ question: '   ' })).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] refuses a question that is too long', async () => {
    await expect(
      ask({ question: 'x'.repeat(MAX_QUESTION + 1) }),
    ).rejects.toBeInstanceOf(UserError);
    expect(askGemini).not.toHaveBeenCalled();
  });

  it('[ERROR] makes the person wait between questions, saying how long', async () => {
    await ask();

    await expect(ask({ now: NOW + 3000 })).rejects.toThrow('7 s');
    expect(askGemini).toHaveBeenCalledTimes(1);
  });

  it('[ERROR] stops after the daily limit', async () => {
    await ask({ now: NOW });
    await ask({ now: NOW + COOLDOWN_MS });
    await ask({ now: NOW + 2 * COOLDOWN_MS });

    await expect(ask({ now: NOW + 3 * COOLDOWN_MS })).rejects.toThrow(
      '3 preguntas',
    );
    expect(askGemini).toHaveBeenCalledTimes(3);
  });

  it('[ERROR] does not count a question that failed', async () => {
    vi.mocked(askGemini).mockRejectedValueOnce(new UpstreamError('x'));

    await expect(ask()).rejects.toBeInstanceOf(UpstreamError);
    const next = await ask({ now: NOW + COOLDOWN_MS });

    expect(next.used).toBe(1);
  });

  it('[SUCCESS] answers and counts the question', async () => {
    const result = await ask();

    expect(askGemini).toHaveBeenCalledWith('¿Qué es un byte?');
    expect(result).toEqual({
      question: '¿Qué es un byte?',
      answer: 'Una respuesta',
      truncated: false,
      used: 1,
      limit: 3,
    });
  });

  it('[SUCCESS] cuts an answer that is too long', async () => {
    vi.mocked(askGemini).mockResolvedValue({
      text: 'a'.repeat(MAX_ANSWER + 500),
      truncated: false,
    });

    const { answer, truncated } = await ask();

    expect(answer).toHaveLength(MAX_ANSWER);
    expect(answer.endsWith('…')).toBe(true);
    expect(truncated).toBe(true);
  });

  it('[SUCCESS] says the answer is incomplete when Gemini cut it', async () => {
    vi.mocked(askGemini).mockResolvedValue({
      text: '1. **18',
      truncated: true,
    });

    await expect(ask()).resolves.toMatchObject({ truncated: true });
  });

  it('[SUCCESS] lets other people ask while one waits', async () => {
    await ask();

    await expect(ask({ userId: 'bob' })).resolves.toMatchObject({ used: 1 });
  });

  it('[SUCCESS] lets the person ask again after the wait, and a new day resets the count', async () => {
    await ask();
    const later = await ask({ now: NOW + COOLDOWN_MS });
    const tomorrow = await ask({ now: NOW + 24 * 3_600_000 });

    expect(later.used).toBe(2);
    expect(tomorrow.used).toBe(1);
  });
});
