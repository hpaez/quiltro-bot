import { getGuildConfig } from '../database';
import { logger } from '../helper/logger';
import {
  DEFAULT_LANGUAGE,
  languageFromDiscordLocale,
  parseLanguage,
} from '../i18n/languages';
import type { Language } from '../i18n/types/i18n.types';
import type {
  InteractionLanguageSource,
  SetGuildLanguageOptions,
} from './types/language.types';

/** Key of the setting that keeps the language of a server. */
export const LANGUAGE_SETTING = 'language';

/**
 * @param guildId - Discord id of the server.
 * @returns The language the server chose, or `undefined` when it never chose one.
 */
export const getGuildLanguage = (guildId: string): Language | undefined =>
  parseLanguage(getGuildConfig().get(guildId, LANGUAGE_SETTING));

/**
 * Saves the language a server answers in.
 *
 * @param options - The server and its language.
 */
export function setGuildLanguage({
  guildId,
  language,
}: SetGuildLanguageOptions): void {
  getGuildConfig().set(guildId, LANGUAGE_SETTING, language);
}

/**
 * Picks the language to answer an interaction in: the one of its server when it chose one,
 * the one of the user's Discord in a private chat, and English everywhere else. A failure to read
 * the setting is logged and answered in English, so it never stops a command.
 *
 * @param interaction - Where it was used and the language of the user's Discord.
 * @returns The language.
 */
export function languageOf({
  guildId,
  locale,
}: InteractionLanguageSource): Language {
  if (!guildId) {
    return languageFromDiscordLocale(locale);
  }

  try {
    return getGuildLanguage(guildId) ?? DEFAULT_LANGUAGE;
  } catch (error) {
    logger.error(`Could not read the language of server ${guildId}`, error);
    return DEFAULT_LANGUAGE;
  }
}
