import { describe, expect, it } from 'vitest';
import {
  currentApiLanguage,
  currentIntlLocale,
  currentLanguage,
  formatText,
  getCatalog,
  t,
  withLanguage,
} from '../../../service/i18n/i18n';
import { en } from '../../../service/i18n/locales/en';
import { es419 } from '../../../service/i18n/locales/es-419';
import type { MessageKey } from '../../../service/i18n/types/i18n.types';
import { Language } from '../../../service/i18n/types/i18n.types';

describe('t', () => {
  it('[ERROR] fails when the key does not lead to a text', () => {
    expect(() => t({ id: 'common.permissions' as MessageKey })).toThrow(
      'Missing text "common.permissions"',
    );
  });

  it('[ERROR] leaves a placeholder as it is when its value is missing', () => {
    expect(t({ id: 'common.slowDown', params: { command: 'ping' } })).toBe(
      '⏳ Slow down. You can use `/ping` again in {seconds} s.',
    );
  });

  it('[SUCCESS] writes English outside of any interaction', () => {
    expect(t({ id: 'common.guildOnly' })).toBe(en.common.guildOnly);
  });

  it('[SUCCESS] fills the placeholders', () => {
    expect(
      t({ id: 'common.slowDown', params: { command: 'ping', seconds: 3 } }),
    ).toBe('⏳ Slow down. You can use `/ping` again in 3 s.');
  });

  it('[SUCCESS] uses the language asked for over the one of the interaction', () => {
    const text = withLanguage({
      language: Language.English,
      run: () => t({ id: 'common.guildOnly', language: Language.Spanish }),
    });

    expect(text).toBe(es419.common.guildOnly);
  });

  it('[SUCCESS] picks the plural form from the count', () => {
    const songs = (count: number, language: Language) =>
      t({ id: 'music.songs', params: { count }, language });

    expect(songs(1, Language.English)).toBe('1 song');
    expect(songs(3, Language.English)).toBe('3 songs');
    expect(songs(1, Language.Spanish)).toBe('1 canción');
    expect(songs(0, Language.Spanish)).toBe('0 canciones');
  });
});

describe('withLanguage', () => {
  it('[SUCCESS] keeps the language after an await', async () => {
    const language = await withLanguage({
      language: Language.Spanish,
      run: async () => {
        await new Promise(resolve => setTimeout(resolve, 1));
        return currentLanguage();
      },
    });

    expect(language).toBe(Language.Spanish);
  });

  it('[SUCCESS] goes back to English when the work ends', () => {
    withLanguage({ language: Language.Spanish, run: () => undefined });

    expect(currentLanguage()).toBe(Language.English);
  });

  it('[SUCCESS] gives the locales of the current language', () => {
    const codes = withLanguage({
      language: Language.Spanish,
      run: () => ({ intl: currentIntlLocale(), api: currentApiLanguage() }),
    });

    expect(codes).toEqual({
      intl: 'es-CL',
      api: {
        short: 'es',
        regional: 'es-MX',
        underscore: 'es_MX',
        steam: 'latam',
      },
    });
    expect(currentIntlLocale()).toBe('en-US');
  });
});

describe('getCatalog', () => {
  it('[SUCCESS] replaces whole lists instead of mixing them', () => {
    expect(getCatalog(Language.Spanish).ping.replies).toBe(es419.ping.replies);
    expect(getCatalog(Language.Spanish).ping.replies).not.toEqual(
      getCatalog(Language.English).ping.replies,
    );
  });

  it('[SUCCESS] builds each catalog once', () => {
    expect(getCatalog(Language.Spanish)).toBe(getCatalog(Language.Spanish));
  });
});

describe('formatText', () => {
  it('[SUCCESS] fills every placeholder, numbers too', () => {
    expect(
      formatText({ template: '{a} + {a} = {b}', params: { a: 1, b: 2 } }),
    ).toBe('1 + 1 = 2');
  });

  it('[SUCCESS] leaves a text without placeholders as it is', () => {
    expect(formatText({ template: 'hola' })).toBe('hola');
  });
});
