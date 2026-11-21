import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getGuildLanguage,
  languageOf,
  LANGUAGE_SETTING,
  setGuildLanguage,
} from '../../../service/business-logic/language';
import { getGuildConfig } from '../../../service/database';
import { logger } from '../../../service/helper/logger';
import { Language } from '../../../service/i18n/types/i18n.types';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => ({
    ...module.databaseMock(),
    getGuildConfig: vi.fn(() => module.databaseMock().getGuildConfig()),
  })),
);
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('getGuildLanguage', () => {
  it('[ERROR] knows nothing of a server that never chose a language', () => {
    expect(getGuildLanguage('guild-new')).toBeUndefined();
  });

  it('[ERROR] ignores a stored value that is not a language', () => {
    useMemoryStores().guildConfig.set('guild-odd', LANGUAGE_SETTING, 'fr');

    expect(getGuildLanguage('guild-odd')).toBeUndefined();
  });

  it('[SUCCESS] reads what the server chose', () => {
    setGuildLanguage({ guildId: 'guild-1', language: Language.Spanish });

    expect(getGuildLanguage('guild-1')).toBe(Language.Spanish);
  });

  it('[SUCCESS] reads a server that chose the retired Spanish of Spain as Spanish', () => {
    useMemoryStores().guildConfig.set('guild-spain', LANGUAGE_SETTING, 'es-ES');

    expect(getGuildLanguage('guild-spain')).toBe(Language.Spanish);
  });
});

describe('languageOf', () => {
  it('[ERROR] answers in English when the setting cannot be read, and logs it', () => {
    vi.mocked(getGuildConfig).mockImplementationOnce(() => {
      throw new Error('closed');
    });

    expect(languageOf({ guildId: 'guild-1', locale: 'es-419' })).toBe(
      Language.English,
    );
    expect(logger.error).toHaveBeenCalledWith(
      'Could not read the language of server guild-1',
      expect.any(Error),
    );
  });

  it('[ERROR] answers in English in a server that never chose, whatever the Discord of the user', () => {
    expect(languageOf({ guildId: 'guild-new', locale: 'es-419' })).toBe(
      Language.English,
    );
  });

  it('[SUCCESS] uses the language of the server', () => {
    setGuildLanguage({ guildId: 'guild-1', language: Language.Spanish });

    expect(languageOf({ guildId: 'guild-1', locale: 'en-US' })).toBe(
      Language.Spanish,
    );
  });

  it('[SUCCESS] uses the language of the Discord of the user in a private chat', () => {
    expect(languageOf({ guildId: null, locale: 'es-ES' })).toBe(
      Language.Spanish,
    );
    expect(languageOf({ locale: 'ja' })).toBe(Language.English);
  });
});
