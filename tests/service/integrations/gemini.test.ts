import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../../../service/helper/config';
import { UpstreamError, UserError } from '../../../service/helper/errors';
import {
  askGemini,
  thinkingConfigFor,
} from '../../../service/integrations/gemini';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const original = { key: config.GEMINI_API_KEY, model: config.GEMINI_MODEL };

/** What a call to `fetch` receives. */
type FetchCall = [string, { headers: Record<string, string>; body: string }];

const answer = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as Response;

const reply = (text: string) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

beforeEach(() => {
  config.GEMINI_API_KEY = 'secret-key';
  config.GEMINI_MODEL = 'some-model';
});

afterEach(() => {
  vi.unstubAllGlobals();
  config.GEMINI_API_KEY = original.key;
  config.GEMINI_MODEL = original.model;
});

describe('askGemini', () => {
  it('[ERROR] says Google is busy when the free limit is reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(answer(429, {}))),
    );

    await expect(askGemini('hola')).rejects.toThrow('ocupada');
  });

  it('[ERROR] turns a failure of the API into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(answer(500, {}))),
    );

    await expect(askGemini('hola')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] turns a network failure into an UpstreamError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );

    await expect(askGemini('hola')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['blocked', { promptFeedback: { blockReason: 'SAFETY' } }],
    ['empty text', reply('   ')],
    ['no parts', { candidates: [{ content: {} }] }],
    ['an odd answer', 'nope'],
  ])('[ERROR] says it cannot answer when the answer is %s', async (_, body) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(answer(200, body))),
    );

    await expect(askGemini('hola')).rejects.toBeInstanceOf(UserError);
  });

  it('[SUCCESS] asks the model with the key in a header, never in the URL', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(answer(200, reply('Hola!'))));
    vi.stubGlobal('fetch', fetchMock);

    await expect(askGemini('¿Qué tal?')).resolves.toEqual({
      text: 'Hola!',
      truncated: false,
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as FetchCall;
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/some-model:generateContent',
    );
    expect(url).not.toContain('secret-key');
    expect(init.headers['x-goog-api-key']).toBe('secret-key');
    expect(JSON.parse(init.body)).toMatchObject({
      contents: [{ role: 'user', parts: [{ text: '¿Qué tal?' }] }],
      generationConfig: {
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingLevel: 'low' },
      },
    });
  });

  it('[SUCCESS] joins the parts of the answer and skips the ones that are not text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          answer(200, {
            candidates: [
              {
                content: {
                  parts: [
                    { text: 'Uno ' },
                    { inline: 1 },
                    { text: 'dos' },
                    'junk',
                  ],
                },
              },
            ],
          }),
        ),
      ),
    );

    await expect(askGemini('x')).resolves.toEqual({
      text: 'Uno dos',
      truncated: false,
    });
  });

  it('[SUCCESS] says the answer is incomplete when the model reached the token limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          answer(200, {
            candidates: [
              {
                content: { parts: [{ text: '1. **18' }] },
                finishReason: 'MAX_TOKENS',
              },
            ],
          }),
        ),
      ),
    );

    await expect(askGemini('x')).resolves.toEqual({
      text: '1. **18',
      truncated: true,
    });
  });

  it('[SUCCESS] works when the key is missing by sending an empty one that Google refuses', async () => {
    config.GEMINI_API_KEY = undefined;
    const fetchMock = vi.fn(() => Promise.resolve(answer(403, {})));
    vi.stubGlobal('fetch', fetchMock);

    await expect(askGemini('x')).rejects.toBeInstanceOf(UpstreamError);
    const [, init] = fetchMock.mock.calls[0] as unknown as FetchCall;
    expect(init.headers['x-goog-api-key']).toBe('');
  });
});

describe('thinkingConfigFor', () => {
  it.each(['gemini-1.5-flash', 'gemini-2.0-flash'])(
    '[SUCCESS] sends no thinking settings to %s, which does not think',
    model => {
      expect(thinkingConfigFor(model)).toBeUndefined();
    },
  );

  it('[SUCCESS] turns thinking off in Gemini 2.5, which takes a budget', () => {
    expect(thinkingConfigFor('gemini-2.5-flash')).toEqual({
      thinkingBudget: 0,
    });
  });

  it.each([
    'gemini-flash-latest',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ])('[SUCCESS] asks %s to think little, so the answer has room', model => {
    expect(thinkingConfigFor(model)).toEqual({ thinkingLevel: 'low' });
  });
});
