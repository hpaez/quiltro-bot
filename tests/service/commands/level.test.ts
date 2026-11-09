import { PermissionFlagsBits } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getLeaderboard,
  getRankCard,
  levelsEnabled,
  resetLevels,
  setLevelsEnabled,
} from '../../../service/business-logic/levels';
import * as level from '../../../service/commands/level';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/levels');

const MANAGE = [PermissionFlagsBits.ManageGuild];
const card = {
  userId: 'user-1',
  level: 2,
  xp: 350,
  xpInLevel: 50,
  xpForLevel: 300,
  rank: 3,
  messages: 20,
};

beforeEach(() => {
  vi.mocked(levelsEnabled).mockReturnValue(true);
});

describe('/level for managers', () => {
  it.each(['enable', 'disable', 'reset'])(
    '[ERROR] %s is only for who manages the server',
    async subcommand => {
      const { interaction } = fakeSlash({ subcommand });

      await expect(level.execute(interaction)).rejects.toThrow(
        /Administrar servidor/,
      );
      expect(setLevelsEnabled).not.toHaveBeenCalled();
      expect(resetLevels).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['enable', true, 'desde ahora'],
    ['disable', false, 'Dejé de dar XP'],
  ])('[SUCCESS] %s changes the server', async (subcommand, enabled, text) => {
    const { interaction, editReply } = fakeSlash({
      subcommand,
      permissions: MANAGE,
    });

    await level.execute(interaction);

    expect(setLevelsEnabled).toHaveBeenCalledWith('guild-1', enabled);
    expect(firstReply(editReply)).toContain(text);
  });

  it('[SUCCESS] reset says how many members lost their XP', async () => {
    vi.mocked(resetLevels).mockReturnValue(7);
    const { interaction, editReply } = fakeSlash({
      subcommand: 'reset',
      permissions: MANAGE,
    });

    await level.execute(interaction);

    expect(firstReply(editReply)).toContain('7 miembros');
  });
});

describe('/level rank and top', () => {
  it.each(['rank', 'top'])(
    '[ERROR] %s says the levels are off',
    async subcommand => {
      vi.mocked(levelsEnabled).mockReturnValue(false);
      const { interaction } = fakeSlash({ subcommand });

      await expect(level.execute(interaction)).rejects.toThrow(/apagados/);
    },
  );

  it('[ERROR] says a member without XP has no level yet', async () => {
    vi.mocked(getRankCard).mockReturnValue(undefined);
    const { interaction } = fakeSlash({ subcommand: 'rank' });

    await expect(level.execute(interaction)).rejects.toThrow(
      /Ana.*todavía no tiene XP/,
    );
  });

  it('[SUCCESS] shows the level of the user', async () => {
    vi.mocked(getRankCard).mockReturnValue(card);
    const { interaction, editReply } = fakeSlash({ subcommand: 'rank' });

    await level.execute(interaction);

    expect(getRankCard).toHaveBeenCalledWith('guild-1', 'user-1');
    expect(JSON.stringify(firstReply(editReply))).toContain('Nivel 2');
  });

  it('[SUCCESS] shows the level of another member', async () => {
    vi.mocked(getRankCard).mockReturnValue(card);
    const other = {
      id: 'user-2',
      displayName: 'Beto',
      displayAvatarURL: () => 'https://cdn.test/b.png',
    };
    const { interaction } = fakeSlash({
      subcommand: 'rank',
      users: { user: other },
    });

    await level.execute(interaction);

    expect(getRankCard).toHaveBeenCalledWith('guild-1', 'user-2');
  });

  it('[SUCCESS] shows the ranking', async () => {
    vi.mocked(getLeaderboard).mockReturnValue([
      { userId: 'u1', level: 5, xp: 1500 },
      { userId: 'u2', level: 4, xp: 1000 },
      { userId: 'u3', level: 3, xp: 700 },
      { userId: 'u4', level: 2, xp: 400 },
    ]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'top' });

    await level.execute(interaction);

    const text = JSON.stringify(firstReply(editReply));
    expect(text).toContain('🥇');
    expect(text).toContain('`4.`');
  });

  it('[SUCCESS] says nobody has XP when the ranking is empty', async () => {
    vi.mocked(getLeaderboard).mockReturnValue([]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'top' });

    await level.execute(interaction);

    expect(JSON.stringify(firstReply(editReply))).toContain('Nadie tiene XP');
  });
});
