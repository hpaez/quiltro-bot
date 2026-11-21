import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_LIST,
  languageFromDiscordLocale,
  parseLanguage,
} from '../../../service/i18n/languages';
import { Language } from '../../../service/i18n/types/i18n.types';

describe('parseLanguage', () => {
  it('[ERROR] knows nothing of a value that is not a language', () => {
    expect(parseLanguage('fr')).toBeUndefined();
    expect(parseLanguage(undefined)).toBeUndefined();
  });

  it('[SUCCESS] reads a stored language', () => {
    expect(parseLanguage('es-419')).toBe(Language.Spanish);
    expect(parseLanguage('en')).toBe(Language.English);
  });

  it('[SUCCESS] reads the retired Spanish of Spain as Spanish', () => {
    expect(parseLanguage('es-ES')).toBe(Language.Spanish);
  });
});

describe('languageFromDiscordLocale', () => {
  it('[ERROR] falls back to English for a locale without a language of its own', () => {
    expect(languageFromDiscordLocale('fr')).toBe(DEFAULT_LANGUAGE);
    expect(languageFromDiscordLocale(undefined)).toBe(Language.English);
  });

  it('[SUCCESS] picks the language of a Discord locale', () => {
    expect(languageFromDiscordLocale('es-419')).toBe(Language.Spanish);
    expect(languageFromDiscordLocale('es-ES')).toBe(Language.Spanish);
    expect(languageFromDiscordLocale('en-GB')).toBe(Language.English);
  });
});

describe('LANGUAGE_LIST', () => {
  it('[SUCCESS] offers English first, the default', () => {
    expect(LANGUAGE_LIST.map(info => info.language)).toEqual([
      Language.English,
      Language.Spanish,
    ]);
    expect(DEFAULT_LANGUAGE).toBe(Language.English);
  });
});
