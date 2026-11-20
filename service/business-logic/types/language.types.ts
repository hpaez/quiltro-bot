import type { Language } from '../../i18n/types/i18n.types';

/** What {@link setGuildLanguage} needs. */
export interface SetGuildLanguageOptions {
  /** Discord id of the server. */
  guildId: string;
  /** Its new language. */
  language: Language;
}

/** The parts of an interaction that decide its language. */
export interface InteractionLanguageSource {
  /** The server where it was used; empty in a private chat. */
  guildId?: string | null;
  /** Language of the user's Discord (`es-419`). */
  locale?: string;
}
