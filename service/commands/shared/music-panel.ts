import type { Client, SendableChannels } from 'discord.js';
import type { Player, Track, UnresolvedTrack } from 'lavalink-client';
import { cancelIdleLeave, getNowPlaying } from '../../business-logic/music';
import { clearSkipVotes } from '../../business-logic/music-access';
import { recordHistory } from '../../business-logic/music-extras';
import { LeaveReason } from '../../business-logic/types/music.types';
import { logger } from '../../helper/logger';
import { shorten } from '../../helper/string';
import { peekLavalink } from '../../integrations/lavalink';
import { buildPlayerMessage } from '../embeds/music';
import type { Panel } from '../types/music-panel.types';
import { languageOf } from '../../business-logic/language';
import { t, withLanguage } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/types/i18n.types';
import type { BackgroundTask } from '../types/music-panel.types';

const panels = new Map<string, Panel>();
const TITLE_LENGTH = 60;
export const PANEL_REFRESH_MS = 15_000;

/**
 * Finds the channel where the bot writes about the music of a server.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 * @returns The channel, or `undefined` when it is gone or the bot cannot write there.
 */
async function textChannelOf(
  client: Client,
  player: Player,
): Promise<SendableChannels | undefined> {
  if (!player.textChannelId) {
    return undefined;
  }

  const channel = await client.channels
    .fetch(player.textChannelId)
    .catch(() => null);
  return channel?.isSendable() ? channel : undefined;
}

/**
 * Takes the buttons off the message of the player, so nobody presses them once it is old.
 *
 * @param guildId - The server.
 */
export async function clearPanel(guildId: string): Promise<void> {
  const panel = panels.get(guildId);
  panels.delete(guildId);
  clearInterval(panel?.timer);

  await panel?.message.edit({ components: [] }).catch(() => undefined);
}

/**
 * Redraws the message of the player with how it is now: where the song goes, the volume, the
 * pause and the queue. It never throws; a message that is gone stops being redrawn.
 *
 * @param guildId - The server.
 */
export async function refreshPanel(guildId: string): Promise<void> {
  const panel = panels.get(guildId);
  if (!panel) {
    return;
  }

  let data: ReturnType<typeof getNowPlaying>;
  try {
    data = getNowPlaying(guildId);
  } catch {
    return;
  }

  await panel.message.edit(buildPlayerMessage(data)).catch(() => {
    if (panels.get(guildId) === panel) {
      clearInterval(panel.timer);
      panels.delete(guildId);
    }
  });
}

/**
 * Shows the song that has just started, with its buttons, and retires the previous message.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 */
async function showPanel(client: Client, player: Player): Promise<void> {
  const current = player.queue.current;
  if (!current) {
    return;
  }

  if (
    player.repeatMode === 'track' &&
    panels.get(player.guildId)?.uri === current.info.uri
  ) {
    return;
  }

  const channel = await textChannelOf(client, player);
  if (!channel) {
    return;
  }

  await clearPanel(player.guildId);
  const message = await channel.send(
    buildPlayerMessage(getNowPlaying(player.guildId)),
  );
  const timer = setInterval(() => {
    void refreshPanel(player.guildId);
  }, PANEL_REFRESH_MS);
  timer.unref();
  panels.set(player.guildId, { message, uri: current.info.uri, timer });
}

/**
 * Tells the text channel that something went wrong with a song.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 * @param track - The song that failed.
 * @param problem - Key of the warning, with a `{title}` placeholder.
 */
async function warnAboutTrack(
  client: Client,
  player: Player,
  track: Track | UnresolvedTrack | null,
  problem: MessageKey,
): Promise<void> {
  const channel = await textChannelOf(client, player);
  const title = track
    ? shorten(track.info.title, TITLE_LENGTH)
    : t({ id: 'music.panel.theSong' });

  await channel?.send(t({ id: problem, params: { title } }));
}

/**
 * @param player - The player that was destroyed.
 * @param reason - Why, as lavalink-client tells it.
 * @returns What to tell the channel when the bot left by itself, or `undefined` when someone
 *   made it leave (that command already answers).
 */
function goodbyeFor(
  player: Player,
  reason: string | undefined,
): string | undefined {
  if (reason === LeaveReason.Alone) {
    return player.voiceChannelId
      ? t({
          id: 'music.panel.leftAloneFrom',
          params: { channel: `<#${player.voiceChannelId}>` },
        })
      : t({ id: 'music.panel.leftAlone' });
  }
  if (reason === LeaveReason.QueueEmpty) {
    return t({ id: 'music.panel.leftQueueEmpty' });
  }
  return undefined;
}

/**
 * Tells the text channel that the bot left the voice channel by itself, and why.
 *
 * @param client - The Discord client.
 * @param player - The player that was destroyed.
 * @param reason - Why, as lavalink-client tells it.
 */
async function sayGoodbye(
  client: Client,
  player: Player,
  reason: string | undefined,
): Promise<void> {
  const text = goodbyeFor(player, reason);
  if (!text) {
    return;
  }

  const channel = await textChannelOf(client, player);
  await channel?.send(text);
}

/**
 * Runs something that nobody waits for, in the language of the server, so its messages
 * speak like the rest of the bot there. A failure is only logged.
 *
 * @param task - What is being done, for which server, and the work.
 */
function inBackground({ what, guildId, run }: BackgroundTask): void {
  withLanguage({ language: languageOf({ guildId }), run }).catch(
    (error: unknown) => {
      logger.error(`Could not ${what}`, error);
    },
  );
}

/**
 * Makes the bot talk about the music: a message with buttons for each song, and a warning when
 * one cannot be played. Does nothing when music is not configured.
 *
 * @param client - The Discord client.
 */
export function watchPlayers(client: Client): void {
  const manager = peekLavalink();
  if (!manager) {
    return;
  }

  manager.on('trackStart', (player, track) => {
    clearSkipVotes(player.guildId);
    if (track) {
      try {
        recordHistory(player.guildId, track);
      } catch (error) {
        logger.warn('Could not save a song in the history', error);
      }
    }
    inBackground({
      what: 'show the player',
      guildId: player.guildId,
      run: () => showPanel(client, player),
    });
  });

  manager.on('trackError', (player, track, payload) => {
    logger.warn('A song could not be played', payload.exception);
    inBackground({
      what: 'warn about a song',
      guildId: player.guildId,
      run: () =>
        warnAboutTrack(client, player, track, 'music.panel.couldNotPlay'),
    });
  });

  manager.on('trackStuck', (player, track) => {
    inBackground({
      what: 'warn about a song',
      guildId: player.guildId,
      run: () => warnAboutTrack(client, player, track, 'music.panel.stuck'),
    });
  });

  manager.on('queueEnd', player => {
    inBackground({
      what: 'tidy the player',
      guildId: player.guildId,
      run: () => clearPanel(player.guildId),
    });
  });

  manager.on('playerDestroy', (player, reason) => {
    cancelIdleLeave(player.guildId);
    clearSkipVotes(player.guildId);
    inBackground({
      what: 'tidy the player',
      guildId: player.guildId,
      run: () => clearPanel(player.guildId),
    });
    inBackground({
      what: 'say goodbye',
      guildId: player.guildId,
      run: () => sayGoodbye(client, player, reason),
    });
  });
}
