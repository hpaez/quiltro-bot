import { describe, expect, it } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { callUpstream, cachedUpstream } from '../../../service/helper/upstream';
import { inLanguage, Language, t, useLanguage } from '../../support/i18n';

const FRIENDLY = 'errors.giphy.unavailable';

useLanguage(Language.SpanishLatam);

describe('callUpstream', () => {
  it('[ERROR] turns any failure into an UpstreamError with the friendly message', async () => {
    const failure = callUpstream(
      'Test',
      FRIENDLY,
      () => Promise.reject(new Error('socket hang up at https://secret.url')),
      'tag',
    );

    await expect(failure).rejects.toBeInstanceOf(UpstreamError);
    await expect(failure).rejects.toMatchObject({
      message: t({ id: FRIENDLY }),
      gifTag: 'tag',
    });
  });

  it('[ERROR] writes the friendly message in the language of the user, with its values', async () => {
    const failure = inLanguage(Language.English, () =>
      callUpstream(
        'Test',
        { id: 'errors.steam.searchUnavailable', params: { name: 'Hades' } },
        () => Promise.reject(new Error('down')),
      ),
    );

    await expect(failure).rejects.toMatchObject({
      message: t({
        id: 'errors.steam.searchUnavailable',
        params: { name: 'Hades' },
        language: Language.English,
      }),
    });
    await expect(failure).rejects.toThrow('**Hades**');
  });

  it('[SUCCESS] returns what the call returns', async () => {
    expect(
      await callUpstream('Test', FRIENDLY, () => Promise.resolve(42)),
    ).toBe(42);
  });
});

describe('cachedUpstream', () => {
  it('[ERROR] fails with the friendly message when there is nothing from before', async () => {
    await expect(
      cachedUpstream('cu-fail', 1000, 'Test', FRIENDLY, () =>
        Promise.reject(new Error('down')),
      ),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      message: t({ id: FRIENDLY }),
    });
  });

  it('[SUCCESS] remembers the result between calls', async () => {
    let calls = 0;
    const call = (): Promise<number> => Promise.resolve((calls += 1));

    const first = await cachedUpstream(
      'cu-remember',
      1000,
      'Test',
      FRIENDLY,
      call,
    );
    const second = await cachedUpstream(
      'cu-remember',
      1000,
      'Test',
      FRIENDLY,
      call,
    );

    expect([first, second, calls]).toEqual([1, 1, 1]);
  });
});
