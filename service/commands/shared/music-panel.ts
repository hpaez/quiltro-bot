import type { Client, SendableChannels } from 'discord.js';
import type { Message } from 'discord.js';
import type { Player, Track, UnresolvedTrack } from 'lavalink-client';
import { cancelIdleLeave, getNowPlaying } from '../../business-logic/music';
import { clearSkipVotes } from '../../business-logic/music-access';
import { recordHistory } from '../../business-logic/music-extras';
import { LEAVE_REASONS } from '../../business-logic/types/music.types';
import { logger } from '../../helper/logger';
import { shorten } from '../../helper/string';
import { peekLavalink } from '../../integrations/lavalink';
import { buildPlayerMessage } from '../embeds/music';

/** The message of the player that is on screen in a server. */
interface Panel {
  message: Message;
  /** Page of the song it shows. */
  uri: string | undefined;
  /** Redraws the message while the song plays, so the bar moves. */
  timer: NodeJS.Timeout;
}

const panels = new Map<string, Panel>();
const TITLE_LENGTH = 60;
/**
 * How often the message is redrawn. Discord limits the edits of a channel, and every few
 * seconds is enough for a bar of a few minutes.
 */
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
  if (!player.textChannelId) return undefined;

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

  // The message may be gone or the channel closed: then there is nothing left to tidy.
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
  if (!panel) return;

  let data: ReturnType<typeof getNowPlaying>;
  try {
    data = getNowPlaying(guildId);
  } catch {
    // Nothing plays right now: the message stays as it is until the next song or the end.
    return;
  }

  await panel.message.edit(buildPlayerMessage(data)).catch(() => {
    // Someone deleted the message, or the bot lost access to the channel.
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
  if (!current) return;

  // A repeated song starts again and again: its message is already there.
  if (
    player.repeatMode === 'track' &&
    panels.get(player.guildId)?.uri === current.info.uri
  ) {
    return;
  }

  const channel = await textChannelOf(client, player);
  if (!channel) return;

  await clearPanel(player.guildId);
  const message = await channel.send(
    buildPlayerMessage(getNowPlaying(player.guildId)),
  );
  const timer = setInterval(() => {
    void refreshPanel(player.guildId);
  }, PANEL_REFRESH_MS);
  // The timer alone must never keep the process alive.
  timer.unref();
  panels.set(player.guildId, { message, uri: current.info.uri, timer });
}

/**
 * Tells the text channel that something went wrong with a song.
 *
 * @param client - The Discord client.
 * @param player - The player of the server.
 * @param track - The song that failed.
 * @param problem - What happened, in a few words.
 */
async function warnAboutTrack(
  client: Client,
  player: Player,
  track: Track | UnresolvedTrack | null,
  problem: string,
): Promise<void> {
  const channel = await textChannelOf(client, player);
  const title = track ? shorten(track.info.title, TITLE_LENGTH) : 'la canción';

  await channel?.send(`⚠️ ${problem} **${title}**. Paso a la siguiente.`);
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
  if (reason === LEAVE_REASONS.alone) {
    const from = player.voiceChannelId
      ? `de <#${player.voiceChannelId}>`
      : 'del canal de voz';
    return `👋 Me desconecté ${from} porque no quedó nadie escuchando.`;
  }
  if (reason === LEAVE_REASONS.queueEmpty) {
    return '👋 Me desconecté porque se acabó la música de la cola. Usa `/music play` cuando quieras más.';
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
  if (!text) return;

  const channel = await textChannelOf(client, player);
  await channel?.send(text);
}

/**
 * Runs something that nobody waits for, so a failure is only logged.
 *
 * @param what - What was being done, for the log.
 * @param work - The work.
 */
function inBackground(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => {
    logger.error(`Could not ${what}`, error);
  });
}

/**
 * Makes the bot talk about the music: a message with buttons for each song, and a warning when
 * one cannot be played. Does nothing when music is not configured.
 *
 * @param client - The Discord client.
 */
export function watchPlayers(client: Client): void {
  const manager = peekLavalink();
  if (!manager) return;

  manager.on('trackStart', (player, track) => {
    clearSkipVotes(player.guildId);
    if (track) {
      try {
        recordHistory(player.guildId, track);
      } catch (error) {
        logger.warn('Could not save a song in the history', error);
      }
    }
    inBackground('show the player', showPanel(client, player));
  });

  manager.on('trackError', (player, track, payload) => {
    logger.warn('A song could not be played', payload.exception);
    inBackground(
      'warn about a song',
      warnAboutTrack(client, player, track, 'No pude reproducir'),
    );
  });

  manager.on('trackStuck', (player, track) => {
    inBackground(
      'warn about a song',
      warnAboutTrack(client, player, track, 'Se trabó'),
    );
  });

  manager.on('queueEnd', player => {
    inBackground('tidy the player', clearPanel(player.guildId));
  });

  manager.on('playerDestroy', (player, reason) => {
    cancelIdleLeave(player.guildId);
    clearSkipVotes(player.guildId);
    inBackground('tidy the player', clearPanel(player.guildId));
    inBackground('say goodbye', sayGoodbye(client, player, reason));
  });
}
