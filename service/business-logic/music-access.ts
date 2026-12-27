import { getGuildConfig } from '../database';
import { UserError } from '../helper/errors';
import type {
  MusicContext,
  MusicSettings,
  SkipDecision,
} from './types/music.types';
import type { MusicSettingsChanges, SkipVote } from './types/music.types';
import { t } from '../i18n/i18n';

const DJ_ROLE_KEY = 'music.dj_role';
const VOTE_SKIP_KEY = 'music.vote_skip';
const SPONSOR_BLOCK_KEY = 'music.sponsorblock';
const ON = '1';

const skipVotes = new Map<string, SkipVote>();

/**
 * @param guildId - The server.
 * @returns Who may control its music, and the other music settings.
 */
export function getMusicSettings(guildId: string): MusicSettings {
  const saved = getGuildConfig().all(guildId);

  return {
    djRoleId: saved[DJ_ROLE_KEY],
    voteSkip: saved[VOTE_SKIP_KEY] === ON,
    sponsorBlock: saved[SPONSOR_BLOCK_KEY] === ON,
  };
}

/**
 * Changes the music settings of a server.
 *
 * @param guildId - The server.
 * @param changes - What to change; `djRoleId: null` removes the DJ role.
 * @returns The settings after the change.
 */
export function updateMusicSettings(
  guildId: string,
  changes: MusicSettingsChanges,
): MusicSettings {
  const store = getGuildConfig();

  if (changes.djRoleId === null) {
    store.remove(guildId, DJ_ROLE_KEY);
  } else if (changes.djRoleId !== undefined) {
    store.set(guildId, DJ_ROLE_KEY, changes.djRoleId);
  }

  if (changes.voteSkip !== undefined) {
    if (changes.voteSkip) {
      store.set(guildId, VOTE_SKIP_KEY, ON);
    } else {
      store.remove(guildId, VOTE_SKIP_KEY);
    }
  }
  if (changes.sponsorBlock !== undefined) {
    if (changes.sponsorBlock) {
      store.set(guildId, SPONSOR_BLOCK_KEY, ON);
    } else {
      store.remove(guildId, SPONSOR_BLOCK_KEY);
    }
  }

  return getMusicSettings(guildId);
}

/**
 * Tells whether somebody has the last word over the music: the managers of the server, the
 * holders of the DJ role, and whoever is alone with the bot.
 *
 * @param context - Who asks.
 * @param settings - The settings of the server.
 * @returns `true` when they may do anything.
 */
function isPrivileged(context: MusicContext, settings: MusicSettings): boolean {
  if (context.canManage) {
    return true;
  }
  if (settings.djRoleId && context.roleIds?.includes(settings.djRoleId)) {
    return true;
  }

  return context.listeners !== undefined && context.listeners <= 1;
}

/** @returns What is told to someone who is not a DJ. */
const djOnlyMessage = (roleId: string): string =>
  t({ id: 'music.djOnly', params: { role: `<@&${roleId}>` } });

/**
 * Checks that the user may control the music (pause, volume, loop...). Everyone may, unless
 * the server chose a DJ role.
 *
 * @param context - Who asks.
 * @throws {UserError} When the server has a DJ role and the user does not have it.
 */
export function assertMayControl(context: MusicContext): void {
  const settings = getMusicSettings(context.guildId);
  if (!settings.djRoleId || isPrivileged(context, settings)) {
    return;
  }

  throw new UserError(djOnlyMessage(settings.djRoleId));
}

/**
 * Decides whether a skip happens now or needs more votes. The DJs, the managers, whoever asked
 * for the song and whoever is alone skip right away; with votes on, everybody else votes.
 *
 * @param context - Who asks.
 * @param songKey - Tells the song apart, so the votes of one song do not count for the next.
 * @param requesterId - Who asked for the song that plays.
 * @returns That it is allowed, or how many votes there are and how many are needed.
 * @throws {UserError} When the server has a DJ role, votes are off and the user is not a DJ.
 */
export function decideSkip(
  context: MusicContext,
  songKey: string,
  requesterId: string | undefined,
): SkipDecision {
  const settings = getMusicSettings(context.guildId);

  if (isPrivileged(context, settings) || requesterId === context.userId) {
    skipVotes.delete(context.guildId);
    return { allowed: true };
  }
  if (!settings.voteSkip) {
    if (!settings.djRoleId) {
      return { allowed: true };
    }
    throw new UserError(djOnlyMessage(settings.djRoleId));
  }

  const needed = Math.floor((context.listeners ?? 2) / 2) + 1;
  let entry = skipVotes.get(context.guildId);
  if (entry?.songKey !== songKey) {
    entry = { songKey, voters: new Set() };
    skipVotes.set(context.guildId, entry);
  }
  entry.voters.add(context.userId);

  if (entry.voters.size >= needed) {
    skipVotes.delete(context.guildId);
    return { allowed: true };
  }
  return { allowed: false, votes: entry.voters.size, needed };
}

/**
 * Forgets the votes of a server (the song changed or the player ended).
 *
 * @param guildId - The server.
 */
export function clearSkipVotes(guildId: string): void {
  skipVotes.delete(guildId);
}

/**
 * Forgets a listener's vote when they leave or move out of the voice channel.
 *
 * @param guildId - The server.
 * @param userId - The listener who left.
 */
export function removeSkipVote(guildId: string, userId: string): void {
  skipVotes.get(guildId)?.voters.delete(userId);
}
