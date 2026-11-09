import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  awardXp,
  getLeaderboard,
  getRankCard,
  levelOf,
  levelsEnabled,
  resetLevels,
  setLevelsEnabled,
  XP_COOLDOWN_MS,
  XP_MAX,
  XP_MIN,
  xpToReach,
} from '../../../service/business-logic/levels';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const GUILD = 'guild-1';

let stores: ReturnType<typeof useMemoryStores>;

/** Gives XP to a member without going through the rules of the cooldown. */
const giveXp = (userId: string, xp: number): void => {
  stores.community.addXp(GUILD, userId, xp, 0);
};

beforeEach(() => {
  stores = useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('levelOf', () => {
  it.each([
    [0, 0],
    [99, 0],
    [100, 1],
    [299, 1],
    [300, 2],
    [599, 2],
    [600, 3],
    [1_000_000, 140],
  ])('[SUCCESS] %i XP is level %i', (xp, level) => {
    expect(levelOf(xp)).toBe(level);
  });

  it('[SUCCESS] agrees with the XP that each level asks for', () => {
    for (let level = 0; level < 200; level += 1) {
      expect(levelOf(xpToReach(level))).toBe(level);
      expect(levelOf(xpToReach(level + 1) - 1)).toBe(level);
    }
  });
});

describe('awardXp', () => {
  it('[ERROR] gives nothing while the server has no levels', () => {
    expect(awardXp(GUILD, 'u1', 1000, () => 0)).toBeUndefined();
    expect(getRankCard(GUILD, 'u1')).toBeUndefined();
  });

  it('[ERROR] gives nothing for messages that come before the cooldown ends', () => {
    setLevelsEnabled(GUILD, true);
    awardXp(GUILD, 'u1', 1000, () => 0);

    expect(
      awardXp(GUILD, 'u1', 1000 + XP_COOLDOWN_MS - 1, () => 0),
    ).toBeUndefined();
    expect(getRankCard(GUILD, 'u1')?.messages).toBe(1);
  });

  it('[SUCCESS] gives between the least and the most XP', () => {
    setLevelsEnabled(GUILD, true);

    awardXp(GUILD, 'u1', 0, () => 0);
    awardXp(GUILD, 'u2', 0, () => 0.999_999);

    expect(getRankCard(GUILD, 'u1')?.xp).toBe(XP_MIN);
    expect(getRankCard(GUILD, 'u2')?.xp).toBe(XP_MAX);
  });

  it('[SUCCESS] gives XP again once the cooldown has passed', () => {
    setLevelsEnabled(GUILD, true);
    awardXp(GUILD, 'u1', 0, () => 0);

    awardXp(GUILD, 'u1', XP_COOLDOWN_MS, () => 0);

    expect(getRankCard(GUILD, 'u1')?.messages).toBe(2);
  });

  it('[SUCCESS] says when the member reaches a new level', () => {
    setLevelsEnabled(GUILD, true);
    giveXp('u1', 90);

    expect(awardXp(GUILD, 'u1', 10 * XP_COOLDOWN_MS, () => 0)).toEqual({
      level: 1,
      leveledUp: true,
    });
    expect(awardXp(GUILD, 'u1', 20 * XP_COOLDOWN_MS, () => 0)).toEqual({
      level: 1,
      leveledUp: false,
    });
  });
});

describe('levels on and off', () => {
  it('[SUCCESS] are off until the server turns them on', () => {
    expect(levelsEnabled(GUILD)).toBe(false);

    setLevelsEnabled(GUILD, true);
    expect(levelsEnabled(GUILD)).toBe(true);

    setLevelsEnabled(GUILD, false);
    expect(levelsEnabled(GUILD)).toBe(false);
  });
});

describe('rank and leaderboard', () => {
  it('[SUCCESS] tell the place, the progress and the best members', () => {
    setLevelsEnabled(GUILD, true);
    giveXp('u1', 150);
    giveXp('u2', 700);

    expect(getRankCard(GUILD, 'u1')).toEqual({
      userId: 'u1',
      level: 1,
      xp: 150,
      xpInLevel: 50,
      xpForLevel: 200,
      rank: 2,
      messages: 1,
    });
    expect(getLeaderboard(GUILD, 5)).toEqual([
      { userId: 'u2', level: 3, xp: 700 },
      { userId: 'u1', level: 1, xp: 150 },
    ]);
  });

  it('[SUCCESS] forget everything on a reset', () => {
    giveXp('u1', 150);

    expect(resetLevels(GUILD)).toBe(1);
    expect(getLeaderboard(GUILD)).toEqual([]);
  });
});
