import { ApplicationCommandOptionType, PermissionFlagsBits } from 'discord.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getGuildLanguage,
  setGuildLanguage,
} from '../../../service/business-logic/language';
import { data, ephemeral, execute } from '../../../service/commands/config';
import { UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';
import { fakeSlash, firstReply } from '../../support/discord';
import { Language, t } from '../../support/i18n';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('/config', () => {
  it('[ERROR] only works inside a server', async () => {
    const { interaction } = fakeSlash({ guildId: null });

    await expect(execute(interaction)).rejects.toThrow(UserError);
  });

  it('[ERROR] does not change the language without Manage Server', async () => {
    const { interaction } = fakeSlash({
      strings: { language: Language.Spanish },
    });

    await expect(execute(interaction)).rejects.toThrow(
      t({
        id: 'common.missingPermission',
        params: { permission: t({ id: 'common.permissions.manageGuild' }) },
      }),
    );
    expect(getGuildLanguage('guild-1')).toBeUndefined();
  });

  it('[SUCCESS] shows English when the server never chose a language', async () => {
    const { interaction, editReply } = fakeSlash({});

    await execute(interaction);

    expect(firstReply(editReply)).toBe(
      t({
        id: 'config.languageCurrent',
        params: { emoji: '🇺🇸', label: 'English' },
      }),
    );
  });

  it('[SUCCESS] shows the language the server chose', async () => {
    setGuildLanguage({ guildId: 'guild-1', language: Language.Spanish });
    const { interaction, editReply } = fakeSlash({});

    await execute(interaction);

    expect(firstReply(editReply)).toContain('Español');
  });

  it('[SUCCESS] saves the new language and already answers in it', async () => {
    const { interaction, editReply } = fakeSlash({
      strings: { language: Language.Spanish },
      permissions: [PermissionFlagsBits.ManageGuild],
    });

    await execute(interaction);

    expect(getGuildLanguage('guild-1')).toBe(Language.Spanish);
    expect(firstReply(editReply)).toBe(
      t({
        id: 'config.languageChanged',
        params: { emoji: '🇨🇱', label: 'Español' },
        language: Language.Spanish,
      }),
    );
  });

  it('[SUCCESS] takes the language as an option of the command itself, with no subcommand', () => {
    const [option, ...rest] = data.toJSON().options ?? [];

    expect(rest).toEqual([]);
    expect(option).toMatchObject({
      type: ApplicationCommandOptionType.String,
      name: 'language',
      required: false,
    });
  });

  it('[SUCCESS] is only for who manages the server, only in servers, and only they see it', () => {
    const json = data.toJSON();

    expect(json.default_member_permissions).toBe(
      String(PermissionFlagsBits.ManageGuild),
    );
    expect(json.contexts).toEqual([0]);
    expect(json.integration_types).toEqual([0]);
    expect(ephemeral).toBe(true);
  });
});
