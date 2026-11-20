import type { APIApplicationCommandOption, Locale } from 'discord.js';
import type { en } from '../locales/en';

/** Languages Quiltro can answer in. The value is what is stored in the settings of a server. */
export enum Language {
  /** English, the default one. */
  English = 'en',
  /** Spanish of Spain. */
  SpanishSpain = 'es-ES',
  /** Spanish of Latin America. */
  SpanishLatam = 'es-419',
}

/** Everything the bot needs to know about one language. */
export interface LanguageInfo {
  /** The language. */
  language: Language;
  /** Name of the language, written in that language (`Español (España)`), for menus. */
  label: string;
  /** Flag shown next to the name. */
  emoji: string;
  /** Locale given to `Intl` to write numbers, money and dates. */
  intlLocale: string;
  /** Discord locales whose users speak it; the first one is where its command texts are registered. */
  discordLocales: Locale[];
  /** Languages to fall back to, in order, when a text is missing in this one. */
  fallbacks: Language[];
  /** How the external APIs call this language, to get their own texts in it. */
  api: ApiLanguageCodes;
}

/** The ways the external APIs name a language. */
export interface ApiLanguageCodes {
  /** Two letters (`es`): Open-Meteo, JustWatch, FACEIT, OpenStreetMap. */
  short: string;
  /** Language and region (`es-MX`): Epic Games, Helldivers 2 and `accept-language` headers. */
  regional: string;
  /** Language and region with an underscore (`es_MX`): Battle.net. */
  underscore: string;
  /** Name used by the Steam store (`latam`). */
  steam: string;
}

/** A text that changes with a count: Intl.PluralRules picks `one` or `other` from `params.count`. */
export interface PluralText {
  /** Text for exactly one (`{count} song`). */
  one: string;
  /** Text for any other amount (`{count} songs`). */
  other: string;
}

/** Every text the bot shows, with the shape of the English catalog. */
export type Catalog = typeof en;

/** A catalog that only has some texts; the rest come from its fallbacks. */
export type PartialCatalog = DeepPartial<Catalog>;

/** Makes every property of an object optional, at any depth (arrays are kept whole). */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends readonly unknown[]
    ? T[K]
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

/** Paths (`fuel.title`) to every text of a catalog that is a string or a {@link PluralText}. */
export type TextPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string | PluralText
    ? `${Prefix}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : TextPaths<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

/** Key of a text of the catalog (`fuel.title`). */
export type MessageKey = TextPaths<Catalog>;

/** Values put in the `{name}` placeholders of a text. */
export type MessageParams = Record<string, string | number>;

/** What {@link t} needs. */
export interface TranslateOptions {
  /** Which text, by its key in the catalog (`fuel.title`). */
  id: MessageKey;
  /** Values for its `{name}` placeholders; `count` also picks the plural form. */
  params?: MessageParams;
  /** Language to use instead of the one of the current interaction. */
  language?: Language;
}

/** What {@link withLanguage} needs. */
export interface WithLanguageOptions<T> {
  /** Language of every text built while `run` works, even across `await`. */
  language: Language;
  /** The work to do in that language. */
  run: () => T;
}

/** What {@link formatText} needs. */
export interface FormatTextOptions {
  /** Text with `{name}` placeholders. */
  template: string;
  /** Values of the placeholders; a missing one leaves the placeholder as it is. */
  params?: MessageParams;
}

/** Slash command texts of one language, by path (`fuel`, `fuel.commune`, `music.play.query`, `wow.region.choice.us`). */
export type CommandTexts = Record<string, string>;

/** A text a person reads in a slash command: a description, or the name of a choice. */
export interface CommandTextPath {
  /** Path of the text (`fuel.commune`). */
  path: string;
  /** The English text, as written in the command. */
  text: string;
}

/** A choice of an option, with the parts the translations read. */
export interface CommandChoiceJSON {
  /** Name shown to the user. */
  name: string;
  /** Value the bot gets. */
  value: string | number;
}

/** An option of a command as Discord gets it, with the parts the translations read. */
export type CommandOptionJSON = APIApplicationCommandOption & {
  /** Options of a subcommand or a group. */
  options?: CommandOptionJSON[];
  /** Fixed values the user picks from. */
  choices?: CommandChoiceJSON[];
};
