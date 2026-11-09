import { getCommunityStore, getGuildConfig } from '../database';
import type {
  LeaderboardEntry,
  RankCard,
  XpResult,
} from './types/community.types';

const ENABLED_KEY = 'levels.enabled';
const ON = '1';

/** Least XP a message gives. */
export const XP_MIN = 15;
/** Most XP a message gives. */
export const XP_MAX = 25;
/** Messages that come sooner than this after one that gave XP give nothing, so spamming does not pay. */
export const XP_COOLDOWN_MS = 60_000;
const XP_PER_STEP = 50;

/**
 * @param level - A level, from 0.
 * @returns The total XP it takes to reach it: 100 for level 1, 300 for level 2, 600 for level 3...
 */
export const xpToReach = (level: number): number =>
  XP_PER_STEP * level * (level + 1);

/**
 * @param xp - Total XP.
 * @returns The level that XP gets.
 */
export function levelOf(xp: number): number {
  let level = Math.floor((Math.sqrt(1 + (4 * xp) / XP_PER_STEP) - 1) / 2);
  // The square root can be off by one near the edges.
  while (xpToReach(level + 1) <= xp) level += 1;
  while (level > 0 && xpToReach(level) > xp) level -= 1;

  return level;
}

/**
 * @param guildId - The server.
 * @returns Whether it gives XP for messages.
 */
export const levelsEnabled = (guildId: string): boolean =>
  getGuildConfig().get(guildId, ENABLED_KEY) === ON;

/**
 * Turns the levels of a server on or off. The XP is kept while they are off.
 *
 * @param guildId - The server.
 * @param enabled - Whether it gives XP for messages.
 */
export function setLevelsEnabled(guildId: string, enabled: boolean): void {
  const store = getGuildConfig();
  if (enabled) store.set(guildId, ENABLED_KEY, ON);
  else store.remove(guildId, ENABLED_KEY);
}

/**
 * Gives XP for a message, if the server has levels on and the member did not earn any lately.
 *
 * @param guildId - The server.
 * @param userId - Who wrote.
 * @param now - Milliseconds since the epoch.
 * @param random - A number from 0 to 1 (changeable for the tests).
 * @returns The level after the message, or `undefined` when nothing was given.
 */
export function awardXp(
  guildId: string,
  userId: string,
  now: number,
  random: () => number = Math.random,
): XpResult | undefined {
  if (!levelsEnabled(guildId)) return undefined;

  const store = getCommunityStore();
  const before = store.getLevel(guildId, userId);
  if (before && now - before.lastXpAt < XP_COOLDOWN_MS) return undefined;

  const amount = XP_MIN + Math.floor(random() * (XP_MAX - XP_MIN + 1));
  const after = store.addXp(guildId, userId, amount, now);
  const level = levelOf(after.xp);

  return { level, leveledUp: level > levelOf(before?.xp ?? 0) };
}

/**
 * @param guildId - The server.
 * @param userId - The member.
 * @returns How they are doing, or `undefined` when they have no XP yet.
 */
export function getRankCard(
  guildId: string,
  userId: string,
): RankCard | undefined {
  const store = getCommunityStore();
  const row = store.getLevel(guildId, userId);
  if (!row) return undefined;

  const level = levelOf(row.xp);
  return {
    userId,
    level,
    xp: row.xp,
    xpInLevel: row.xp - xpToReach(level),
    xpForLevel: xpToReach(level + 1) - xpToReach(level),
    rank: store.rankOf(guildId, userId),
    messages: row.messages,
  };
}

/**
 * @param guildId - The server.
 * @param limit - How many members to show.
 * @returns The members with the most XP, the best first.
 */
export const getLeaderboard = (
  guildId: string,
  limit = 10,
): LeaderboardEntry[] =>
  getCommunityStore()
    .topLevels(guildId, limit)
    .map(row => ({ userId: row.userId, level: levelOf(row.xp), xp: row.xp }));

/**
 * Forgets the XP of everybody in a server.
 *
 * @param guildId - The server.
 * @returns How many members had XP.
 */
export const resetLevels = (guildId: string): number =>
  getCommunityStore().resetLevels(guildId);
