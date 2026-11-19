import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forgetGuild,
  forgetLeftGuilds,
} from '../../../service/business-logic/guild-data';
import { logger } from '../../../service/helper/logger';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('forgetGuild', () => {
  beforeEach(() => {
    useMemoryStores();
  });

  afterEach(() => {
    closeMemoryStores();
  });

  it('[SUCCESS] deletes what the server left and says how much it was', () => {
    const { guildConfig } = useMemoryStores();
    guildConfig.set('guild-1', 'music.dj_role', 'role-1');

    expect(forgetGuild('guild-1')).toEqual({
      settings: 1,
      history: 0,
      feeds: 0,
    });
    expect(guildConfig.all('guild-1')).toEqual({});
    expect(logger.info).toHaveBeenCalledWith(
      'Forgot server guild-1: 1 settings, 0 songs of the history and 0 subscriptions',
    );
  });
});

describe('forgetLeftGuilds', () => {
  afterEach(() => {
    closeMemoryStores();
  });

  it('[ERROR] forgets nothing when Discord sent no servers', () => {
    const { guildConfig } = useMemoryStores();
    guildConfig.set('guild-1', 'music.dj_role', 'role-1');

    expect(forgetLeftGuilds([])).toEqual([]);
    expect(guildConfig.all('guild-1')).toEqual({ 'music.dj_role': 'role-1' });
  });

  it('[SUCCESS] forgets only the servers the bot is no longer in', () => {
    const { guildConfig, music } = useMemoryStores();
    guildConfig.set('guild-1', 'music.dj_role', 'role-1');
    music.addHistory('guild-2', {
      title: 'Song',
      author: 'Band',
      durationMs: 1_000,
    });

    expect(forgetLeftGuilds(['guild-1', 'guild-3'])).toEqual(['guild-2']);
    expect(guildConfig.all('guild-1')).toEqual({ 'music.dj_role': 'role-1' });
    expect(music.recentHistory('guild-2', 10)).toEqual([]);
  });
});
