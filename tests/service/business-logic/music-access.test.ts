import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  assertMayControl,
  clearSkipVotes,
  decideSkip,
  getMusicSettings,
  removeSkipVote,
  updateMusicSettings,
} from '../../../service/business-logic/music-access';
import type { GuildConfigStore } from '../../../service/database/types/guild-config.types';
import type { MusicContext } from '../../../service/business-logic/types/music.types';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createGuildConfigStore } from '../../../service/database/guild-config';
import { UserError } from '../../../service/helper/errors';

const database = vi.hoisted((): { store: GuildConfigStore | undefined } => ({
  store: undefined,
}));
vi.mock('../../../service/database', () => ({
  getGuildConfig: () => database.store,
}));

const GUILD = 'guild-1';
const listener: MusicContext = {
  guildId: GUILD,
  voiceChannelId: 'voice-1',
  textChannelId: 'text-1',
  userId: 'user-1',
  roleIds: [],
  canManage: false,
  listeners: 4,
};

let db: DatabaseSync;

beforeEach(() => {
  db = openDatabase(IN_MEMORY);
  database.store = createGuildConfigStore(db);
});

afterEach(() => {
  clearSkipVotes(GUILD);
  db.close();
});

describe('music settings', () => {
  it('[SUCCESS] start with no DJ, no votes and no SponsorBlock', () => {
    expect(getMusicSettings(GUILD)).toEqual({
      djRoleId: undefined,
      voteSkip: false,
      sponsorBlock: false,
    });
  });

  it('[SUCCESS] save each change, and remove what is turned off', () => {
    updateMusicSettings(GUILD, {
      djRoleId: 'role-1',
      voteSkip: true,
      sponsorBlock: true,
    });
    expect(getMusicSettings(GUILD)).toEqual({
      djRoleId: 'role-1',
      voteSkip: true,
      sponsorBlock: true,
    });

    const settings = updateMusicSettings(GUILD, {
      djRoleId: null,
      voteSkip: false,
      sponsorBlock: false,
    });

    expect(settings).toEqual({
      djRoleId: undefined,
      voteSkip: false,
      sponsorBlock: false,
    });
  });

  it('[SUCCESS] keep what a change does not mention', () => {
    updateMusicSettings(GUILD, { djRoleId: 'role-1' });

    expect(updateMusicSettings(GUILD, {}).djRoleId).toBe('role-1');
  });
});

describe('assertMayControl', () => {
  it('[ERROR] keeps out whoever lacks the DJ role', () => {
    updateMusicSettings(GUILD, { djRoleId: 'role-1' });

    expect(() => assertMayControl(listener)).toThrow(UserError);
    expect(() => assertMayControl(listener)).toThrow('<@&role-1>');
  });

  it('[SUCCESS] lets everybody in when the server has no DJ role', () => {
    expect(() => assertMayControl(listener)).not.toThrow();
  });

  it.each([
    ['a DJ', { roleIds: ['role-1'] }],
    ['a manager', { canManage: true }],
    ['somebody alone with the bot', { listeners: 1 }],
  ])('[SUCCESS] lets %s in', (_, change) => {
    updateMusicSettings(GUILD, { djRoleId: 'role-1' });

    expect(() => assertMayControl({ ...listener, ...change })).not.toThrow();
  });

  it('[SUCCESS] does not take a context without roles or listeners for a DJ', () => {
    updateMusicSettings(GUILD, { djRoleId: 'role-1' });
    const bare: MusicContext = {
      guildId: GUILD,
      voiceChannelId: 'v',
      textChannelId: 't',
      userId: 'u',
    };

    expect(() => assertMayControl(bare)).toThrow(UserError);
  });
});

describe('decideSkip', () => {
  it('[ERROR] tells whoever is not a DJ that only DJs skip when there are no votes', () => {
    updateMusicSettings(GUILD, { djRoleId: 'role-1' });

    expect(() => decideSkip(listener, 'song', 'other')).toThrow('<@&role-1>');
  });

  it('[SUCCESS] lets anybody skip when there are no DJ and no votes', () => {
    expect(decideSkip(listener, 'song', 'other')).toEqual({ allowed: true });
  });

  it.each([
    ['whoever asked for the song', { userId: 'owner' }, 'owner'],
    ['a DJ', { roleIds: ['role-1'] }, 'other'],
  ])(
    '[SUCCESS] lets %s skip right away even with votes',
    (_, change, requester) => {
      updateMusicSettings(GUILD, { djRoleId: 'role-1', voteSkip: true });

      expect(decideSkip({ ...listener, ...change }, 'song', requester)).toEqual(
        {
          allowed: true,
        },
      );
    },
  );

  it('[SUCCESS] counts the votes until most listeners agree', () => {
    updateMusicSettings(GUILD, { voteSkip: true });
    const vote = (userId: string) =>
      decideSkip({ ...listener, userId }, 'song', 'other');

    expect(vote('a')).toEqual({ allowed: false, votes: 1, needed: 3 });
    expect(vote('a')).toEqual({ allowed: false, votes: 1, needed: 3 });
    expect(vote('b')).toEqual({ allowed: false, votes: 2, needed: 3 });
    expect(vote('c')).toEqual({ allowed: true });
    expect(vote('a')).toEqual({ allowed: false, votes: 1, needed: 3 });
  });

  it('[SUCCESS] removes votes from listeners who leave the channel', () => {
    updateMusicSettings(GUILD, { voteSkip: true });
    const vote = (userId: string) =>
      decideSkip({ ...listener, userId }, 'song', 'other');

    expect(vote('a')).toEqual({
      allowed: false,
      votes: 1,
      needed: 3,
    });

    removeSkipVote(GUILD, 'a');

    expect(vote('b')).toEqual({
      allowed: false,
      votes: 1,
      needed: 3,
    });
    expect(vote('c')).toEqual({
      allowed: false,
      votes: 2,
      needed: 3,
    });
  });

  it('[SUCCESS] forgets the votes of the previous song', () => {
    updateMusicSettings(GUILD, { voteSkip: true });

    decideSkip({ ...listener, userId: 'a' }, 'first', 'other');

    expect(decideSkip({ ...listener, userId: 'b' }, 'second', 'other')).toEqual(
      {
        allowed: false,
        votes: 1,
        needed: 3,
      },
    );
  });

  it('[SUCCESS] asks for two votes when the number of listeners is unknown', () => {
    updateMusicSettings(GUILD, { voteSkip: true });
    const unknown: MusicContext = { ...listener };
    delete unknown.listeners;

    expect(decideSkip(unknown, 'song', 'other')).toEqual({
      allowed: false,
      votes: 1,
      needed: 2,
    });
  });
});
