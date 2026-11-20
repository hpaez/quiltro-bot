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
  [Language.SpanishSpain]: {
    language: Language.SpanishSpain,
    label: 'Español (España)',
    emoji: '🇪🇸',
    intlLocale: 'es-ES',
    discordLocales: [Locale.SpanishES],
    fallbacks: [Language.SpanishLatam, Language.English],
    api: {
      short: 'es',
      regional: 'es-ES',
      underscore: 'es_ES',
      steam: 'spanish',
    },
  },
  [Language.SpanishLatam]: {
    language: Language.SpanishLatam,
    label: 'Español (Latinoamérica)',
    emoji: '🌎',
    intlLocale: 'es-CL',
    discordLocales: [Locale.SpanishLATAM],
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

/**
 * Reads a language stored in the settings.
 *
 * @param value - What was stored (`es-419`).
 * @returns The language, or `undefined` when the value is not one.
 */
export const parseLanguage = (
  value: string | undefined,
): Language | undefined =>
  LANGUAGE_LIST.find(info => info.language === value)?.language;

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
