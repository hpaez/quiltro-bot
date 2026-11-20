import { AsyncLocalStorage } from 'node:async_hooks';
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages';
import { en } from './locales/en';
import { esES } from './locales/es-es';
import { es419 } from './locales/es-419';
import type {
  ApiLanguageCodes,
  Catalog,
  FormatTextOptions,
  MessageKey,
  PartialCatalog,
  PluralText,
  TranslateOptions,
  WithLanguageOptions,
} from './types/i18n.types';
import { Language } from './types/i18n.types';

const PLACEHOLDER = /\{(\w+)\}/g;

/** The texts each language has of its own; what is missing comes from its fallbacks. */
export const CATALOGS: Record<Language, PartialCatalog> = {
  [Language.English]: en,
  [Language.SpanishSpain]: esES,
  [Language.SpanishLatam]: es419,
};

const context = new AsyncLocalStorage<Language>();
const merged = new Map<Language, Catalog>();

/**
 * Tells whether a value is a plain object (a section of a catalog), not a text or a list.
 *
 * @param value - Any value of a catalog.
 * @returns Whether it is a section.
 */
const isSection = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Puts the texts of `override` on top of `base`, section by section.
 *
 * @param base - The complete catalog.
 * @param override - The texts that replace those of `base`.
 * @returns A new catalog; neither argument changes.
 */
function mergeSections(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const [key, value] of Object.entries(override)) {
    const current = result[key];
    result[key] =
      isSection(current) && isSection(value) && !isPluralText(value)
        ? mergeSections(current, value)
        : value;
  }

  return result;
}

/**
 * @param value - Any value of a catalog.
 * @returns Whether it is a text with plural forms.
 */
const isPluralText = (value: unknown): value is PluralText =>
  isSection(value) &&
  typeof value.one === 'string' &&
  typeof value.other === 'string';

/**
 * The complete catalog of a language: its own texts on top of those of its fallbacks.
 *
 * @param language - The language.
 * @returns Every text, in that language whenever it has it.
 */
export function getCatalog(language: Language = currentLanguage()): Catalog {
  const ready = merged.get(language);
  if (ready) {
    return ready;
  }

  const chain = [language, ...LANGUAGES[language].fallbacks].reverse();
  const catalog = chain.reduce<Record<string, unknown>>(
    (result, next) => mergeSections(result, CATALOGS[next]),
    {},
  ) as Catalog;

  merged.set(language, catalog);
  return catalog;
}

/**
 * Runs some work in a language: every text built inside it, even after an `await`, uses it.
 *
 * @param options - The language and the work.
 * @returns Whatever the work returns.
 */
export function withLanguage<T>({ language, run }: WithLanguageOptions<T>): T {
  return context.run(language, run);
}

/**
 * @returns The language of the interaction being answered, or the default one outside of any.
 */
export function currentLanguage(): Language {
  return context.getStore() ?? DEFAULT_LANGUAGE;
}

/**
 * @returns The `Intl` locale of the current language, to write numbers, money and dates.
 */
export function currentIntlLocale(): string {
  return LANGUAGES[currentLanguage()].intlLocale;
}

/**
 * @returns How the external APIs call the current language.
 */
export function currentApiLanguage(): ApiLanguageCodes {
  return LANGUAGES[currentLanguage()].api;
}

/**
 * Puts values in the `{name}` placeholders of a text.
 *
 * @param options - The text and the values.
 * @returns The text with the values; placeholders without a value stay as they are.
 */
export function formatText({
  template,
  params = {},
}: FormatTextOptions): string {
  return template.replace(PLACEHOLDER, (placeholder, name: string) => {
    const value = params[name];
    return value === undefined ? placeholder : String(value);
  });
}

/**
 * Finds a text of a catalog by its key.
 *
 * @param catalog - Where to look.
 * @param key - Path of the text (`fuel.title`).
 * @returns The text or its plural forms.
 * @throws When the key does not lead to a text (only possible with a key built at runtime).
 */
function lookup(catalog: Catalog, key: MessageKey): string | PluralText {
  const value = key
    .split('.')
    .reduce<unknown>(
      (section, part) => (isSection(section) ? section[part] : undefined),
      catalog,
    );

  if (typeof value === 'string' || isPluralText(value)) {
    return value;
  }

  throw new Error(`Missing text "${key}"`);
}

/**
 * Gives a text in the current language (or the one asked for), with its placeholders filled in.
 * Plural texts pick their form from `params.count`.
 *
 * @param options - The key, the values of the placeholders and, optionally, the language.
 * @returns The text, ready to show.
 */
export function t({ id, params, language }: TranslateOptions): string {
  const chosen = language ?? currentLanguage();
  const text = lookup(getCatalog(chosen), id);

  if (typeof text === 'string') {
    return formatText({ template: text, params });
  }

  const count = Number(params?.count ?? 0);
  const form = new Intl.PluralRules(LANGUAGES[chosen].intlLocale).select(count);

  return formatText({
    template: form === 'one' ? text.one : text.other,
    params,
  });
}
