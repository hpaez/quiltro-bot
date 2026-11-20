import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPingReply } from '../../../service/business-logic/ping';
import { getGif } from '../../../service/integrations/giphy';
import {
  getCatalog,
  inLanguage,
  Language,
  useLanguage,
} from '../../support/i18n';

vi.mock('../../../service/integrations/giphy');

afterEach(() => {
  vi.restoreAllMocks();
});

/** Makes the random numbers come out in this order (the first picks the joke, the second the gif). */
const rolls = (...values: number[]): void => {
  const random = vi.spyOn(Math, 'random');
  for (const value of values) {
    random.mockReturnValueOnce(value);
  }
};

useLanguage(Language.SpanishLatam);

describe('getPingReply', () => {
  it('[ERROR] answers without a gif when Giphy fails', async () => {
    rolls(0, 0);
    vi.mocked(getGif).mockRejectedValue(new Error('down'));

    const reply = await getPingReply(42);

    expect(reply.gif).toBeUndefined();
    expect(reply.text).toContain('(42 ms)');
  });

  it('[SUCCESS] tells the jokes of the language of the server', async () => {
    rolls(0, 0.9);

    const reply = await inLanguage(Language.English, () => getPingReply(7));

    expect(reply.text).toBe(
      `${getCatalog(Language.English).ping.replies[0]?.text} (7 ms)`,
    );
  });

  it('[SUCCESS] adds the latency to the joke', async () => {
    rolls(0, 0.9);

    const reply = await getPingReply(123);

    expect(reply.text).toMatch(/^Pong! .+ \(123 ms\)$/);
  });

  it('[SUCCESS] adds a gif about the joke most of the time', async () => {
    rolls(0, 0.5);
    vi.mocked(getGif).mockResolvedValue('https://g/finger.gif');

    await expect(getPingReply(1)).resolves.toEqual({
      text: 'Pong! chupenla hijos del pico mio (1 ms)',
      gif: 'https://g/finger.gif',
    });
    expect(getGif).toHaveBeenCalledWith('middle finger');
  });

  it('[SUCCESS] sometimes answers without asking for a gif', async () => {
    rolls(0, 0.85);

    const reply = await getPingReply(1);

    expect(reply).toEqual({ text: 'Pong! chupenla hijos del pico mio (1 ms)' });
    expect(getGif).not.toHaveBeenCalled();
  });

  it('[SUCCESS] can pick the last joke', async () => {
    rolls(0.999, 0.9);

    expect((await getPingReply(1)).text).toContain('el abuelo');
  });

  it('[SUCCESS] still answers if the random pick falls outside the list', async () => {
    rolls(1, 0.9);

    expect((await getPingReply(5)).text).toMatch(/\(5 ms\)$/);
  });
});
