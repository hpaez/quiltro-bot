import { aroundEach } from 'vitest';
import { getCatalog, t, withLanguage } from '../../service/i18n/i18n';
import { LANGUAGE_LIST, LANGUAGES } from '../../service/i18n/languages';
import { Language } from '../../service/i18n/types/i18n.types';

export { getCatalog, Language, LANGUAGE_LIST, LANGUAGES, t, withLanguage };

/**
 * Runs every test of the file (or of the `describe` where it is called) in a language, as if
 * the server had chosen it. Without it the tests run in English, the default language.
 *
 * @param language - The language of the texts the bot builds.
 */
export function useLanguage(language: Language): void {
  aroundEach(async runTest => {
    await withLanguage({ language, run: runTest });
  });
}

/**
 * Runs a piece of a test in a language and gives back what it returned.
 *
 * @param language - The language.
 * @param run - The work.
 * @returns What the work returned.
 */
export const inLanguage = <T>(language: Language, run: () => T): T =>
  withLanguage({ language, run });
