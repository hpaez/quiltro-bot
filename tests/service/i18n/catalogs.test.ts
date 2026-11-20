import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../../service/i18n/i18n';
import { en } from '../../../service/i18n/locales/en';
import { Language } from '../../../service/i18n/types/i18n.types';

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Flattens a catalog into its texts by key (`fuel.title`), lists included as `ping.replies.0.text`.
 *
 * @param value - A catalog or a part of it.
 * @param prefix - Key of the part.
 * @returns Every text by its key.
 */
function flatten(value: unknown, prefix = ''): Map<string, string> {
  if (typeof value === 'string') {
    return new Map([[prefix, value]]);
  }
  const texts = new Map<string, string>();
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      for (const entry of flatten(child, prefix ? `${prefix}.${key}` : key)) {
        texts.set(...entry);
      }
    }
  }
  return texts;
}

/**
 * @param text - A text of a catalog.
 * @returns Its placeholders, sorted and without repeats.
 */
const placeholdersOf = (text: string): string[] =>
  [
    ...new Set([...text.matchAll(PLACEHOLDER)].map(match => match[1] ?? '')),
  ].sort();

/**
 * @param key - Key of a text.
 * @returns The key of the list it belongs to, when it is in a list (`ping.replies`).
 */
const listOf = (key: string): string | undefined =>
  /^(.*?)\.\d+(?:\.|$)/.exec(key)?.[1];

const english = flatten(en);
const others = Object.entries(CATALOGS).filter(
  ([language]) => language !== String(Language.English),
);

describe.each(others)('the %s catalog', (_language, catalog) => {
  const texts = flatten(catalog);

  it('[ERROR] has no text that English does not have', () => {
    const extra = [...texts.keys()].filter(
      key => !english.has(key) && !listOf(key),
    );

    expect(extra).toEqual([]);
  });

  it('[ERROR] uses the same placeholders as English in every text', () => {
    const different = [...texts]
      .filter(([key]) => english.has(key) && !listOf(key))
      .filter(
        ([key, text]) =>
          placeholdersOf(text).join() !==
          placeholdersOf(english.get(key) ?? '').join(),
      )
      .map(([key]) => key);

    expect(different).toEqual([]);
  });

  it('[ERROR] has no empty text', () => {
    const empty = [...texts]
      .filter(([, text]) => text.trim() === '')
      .map(([key]) => key);

    expect(empty).toEqual([]);
  });
});

describe('the English catalog', () => {
  it('[ERROR] has no empty text', () => {
    const empty = [...english]
      .filter(([, text]) => text.trim() === '')
      .map(([key]) => key);

    expect(empty).toEqual([]);
  });

  it('[SUCCESS] has a joke and a gif for every ping reply', () => {
    expect(en.ping.replies.length).toBeGreaterThan(0);
    for (const reply of en.ping.replies) {
      expect(reply.text).toMatch(/^Pong!/);
      expect(reply.gifTag).not.toBe('');
    }
  });
});
