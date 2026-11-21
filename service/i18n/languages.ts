import { Locale } from 'discord.js';
import type { LanguageInfo } from './types/i18n.types';
import { Language } from './types/i18n.types';

/** The language of a server that never chose one. */
export const DEFAULT_LANGUAGE = Language.English;

/** Everything about each language, in the order they are offered. */
export const LANGUAGES: Record<Language, LanguageInfo> = {
  [Language.English]: {
    language: Language.English,
    label: 'English',
    emoji: '🇺🇸',
    intlLocale: 'en-US',
    discordLocales: [Locale.EnglishUS, Locale.EnglishGB],
    fallbacks: [],
    api: {
      short: 'en',
      regional: 'en-US',
      underscore: 'en_US',
      steam: 'english',
    },
  },
  [Language.Spanish]: {
    language: Language.Spanish,
    label: 'Español',
    emoji: '🇨🇱',
    intlLocale: 'es-CL',
    discordLocales: [Locale.SpanishLATAM, Locale.SpanishES],
    fallbacks: [Language.English],
    api: {
      short: 'es',
      regional: 'es-MX',
      underscore: 'es_MX',
      steam: 'latam',
    },
  },
};

/** Every language, in the order they are offered. */
export const LANGUAGE_LIST: readonly LanguageInfo[] = Object.values(LANGUAGES);

/** Values a server could store before, with the language that replaced them. */
export const RETIRED_LANGUAGES: Readonly<Record<string, Language>> = {
  'es-ES': Language.Spanish,
};

/**
 * Reads a language stored in the settings. A retired one (`es-ES`) gives the language that replaced it.
 *
 * @param value - What was stored (`es-419`).
 * @returns The language, or `undefined` when the value is not one.
 */
export const parseLanguage = (
  value: string | undefined,
): Language | undefined =>
  LANGUAGE_LIST.find(info => info.language === value)?.language ??
  (value === undefined ? undefined : RETIRED_LANGUAGES[value]);

/**
 * Picks the language for a Discord locale (the one of a user's app, or of a server).
 *
 * @param locale - The Discord locale (`es-419`, `en-GB`, `fr`).
 * @returns The language that speaks it, or the default one.
 */
export const languageFromDiscordLocale = (
  locale: string | undefined,
): Language =>
  LANGUAGE_LIST.find(info =>
    info.discordLocales.some(discordLocale => discordLocale === locale),
  )?.language ?? DEFAULT_LANGUAGE;
