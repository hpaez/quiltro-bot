import type {
  LavalinkNode,
  Player,
  Track,
  UnresolvedTrack,
} from 'lavalink-client';
import { cached } from '../helper/cache';
import { config } from '../helper/config';
import { NotFoundError, UpstreamError, UserError } from '../helper/errors';
import { stringOf } from '../helper/guards';
import { logger } from '../helper/logger';
import { normalizeText, shorten } from '../helper/string';
import {
  DEFAULT_SEARCH_PLATFORM,
  getLavalink,
  peekLavalink,
} from '../integrations/lavalink';
import type {
  LoopMode,
  MusicContext,
  MusicSuggestion,
  MusicTrack,
  NowPlayingData,
  PlayResult,
  QueuePage,
  SkipResult,
} from './types/music.types';

/** Volume of a new player, in percent. */
const DEFAULT_VOLUME = 50;
/** Songs the queue holds at most, so a huge playlist cannot fill the memory. */
const MAX_QUEUE_SIZE = 500;
/** Songs shown in each page of `/queue`. */
export const QUEUE_PAGE_SIZE = 10;

const MIN_SUGGESTION_LENGTH = 2;
const MAX_SUGGESTIONS = 10;
const SUGGESTION_TTL_MS = 60_000;
/** Discord cuts the choices of an autocomplete at 100 characters. */
const MAX_CHOICE_LENGTH = 100;
const MS_PER_MINUTE = 60_000;
const LINK_PATTERN = /^https?:\/\//i;
const SOURCE_BLOCKED_PATTERN = /sign in|not a bot|login/i;

const NOTHING_PLAYING = '🔇 No estoy reproduciendo nada en este servidor.';

/** Next mode of the loop button: off, then the song, then the whole queue. */
const NEXT_LOOP_MODE: Record<LoopMode, LoopMode> = {
  off: 'track',
  track: 'queue',
  queue: 'off',
};

/** Timers of the servers where the bot waits for someone to come back before leaving. */
const idleTimers = new Map<string, NodeJS.Timeout>();

/**
 * Turns a song of Lavalink into what the embeds need.
 *
 * @param track - A song, resolved or not.
 * @returns The song with plain values.
 */
function toMusicTrack(track: Track | UnresolvedTrack): MusicTrack {
  const { info } = track;

  return {
    title: info.title,
    author: info.author ?? 'Desconocido',
    url: info.uri,
    durationMs: info.duration ?? 0,
    artworkUrl: info.artworkUrl ?? undefined,
    isStream: info.isStream ?? false,
    requesterId: stringOf(track.requester),
  };
}

/**
 * @param player - The player of a server.
 * @returns Whether it is playing, paused or has songs waiting.
 */
const isBusy = (player: Player): boolean =>
  player.playing || player.paused || player.queue.tracks.length > 0;

/**
 * Finds the player of a server and checks that the user is in its voice channel,
 * which is what allows to control the music.
 *
 * @param context - Who asks.
 * @returns The player.
 * @throws {UserError} When nothing is playing there, or the user is somewhere else.
 */
function controlledPlayer(context: MusicContext): Player {
  const player = getLavalink().getPlayer(context.guildId);

  if (!player) throw new UserError(NOTHING_PLAYING);
  if (context.voiceChannelId !== player.voiceChannelId) {
    throw new UserError(
      '🎧 Tienes que estar en mi canal de voz para controlar la música.',
    );
  }

  return player;
}

/**
 * @param player - The player of a server.
 * @returns The current song with how the player is doing.
 * @throws {UserError} When no song is playing.
 */
function nowPlayingOf(player: Player): NowPlayingData {
  const current = player.queue.current;
  if (!current) throw new UserError(NOTHING_PLAYING);

  return {
    track: toMusicTrack(current),
    positionMs: player.position,
    paused: player.paused,
    volume: player.volume,
    loop: player.repeatMode,
    upNext: player.queue.tracks.length,
  };
}

/**
 * @param manager - The Lavalink client.
 * @returns The Lavalink server that has the least work.
 * @throws {UpstreamError} When none is connected.
 */
function pickNode(manager: ReturnType<typeof getLavalink>): LavalinkNode {
  const [node] = manager.nodeManager.leastUsedNodes();
  if (!node) {
    throw new UpstreamError(
      '🎵 El servidor de música no responde ahora mismo. Prueba de nuevo en un momento.',
    );
  }

  return node;
}

/**
 * Asks Lavalink for the songs behind a link or a name.
 *
 * @param query - A link (YouTube, Spotify, SoundCloud...) or what to search for.
 * @param userId - Who asks, kept as the requester of the songs.
 * @returns The songs, and the name of the playlist when it is one.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When the source refuses or fails.
 */
async function findTracks(
  query: string,
  userId: string,
): Promise<{
  /** The song, or the first song of the playlist. */
  first: Track;
  tracks: Track[];
  kind: PlayResult['kind'];
  playlistName: string | undefined;
}> {
  const result = await pickNode(getLavalink()).search({ query }, userId);

  if (result.loadType === 'error') {
    const reason = result.exception?.message ?? '';
    logger.warn(`Lavalink could not load "${query}"`, reason);
    throw new UpstreamError(
      SOURCE_BLOCKED_PATTERN.test(reason)
        ? '🚧 YouTube me bloqueó esta vez. Prueba con otra canción o más tarde.'
        : '⚠️ No pude cargar eso: la fuente respondió con un error. Prueba con otro enlace o búsqueda.',
    );
  }

  const [first] = result.tracks;
  if (result.loadType === 'empty' || !first) {
    throw new NotFoundError(
      `🔍 No encontré nada para «${shorten(query, 80)}».`,
    );
  }

  if (result.loadType === 'playlist') {
    return {
      first,
      tracks: result.tracks,
      kind: 'playlist',
      playlistName: result.playlist?.name,
    };
  }

  // A search returns many songs and the user wants the first.
  return { first, tracks: [first], kind: 'track', playlistName: undefined };
}

/**
 * Plays a link or a name: joins the voice channel of the user, adds the songs to the queue
 * and starts playing when nothing was.
 *
 * @param context - Who asks, and from where.
 * @param query - A link (YouTube, Spotify, SoundCloud...) or what to search for.
 * @returns What was added and where.
 * @throws {UserError} When the user is not in a voice channel, or the bot plays in another one.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When the source refuses or fails.
 */
export async function playMusic(
  context: MusicContext,
  query: string,
): Promise<PlayResult> {
  const { voiceChannelId } = context;
  if (!voiceChannelId) {
    throw new UserError(
      '🎧 Entra primero a un canal de voz y vuelve a probar.',
    );
  }

  const manager = getLavalink();
  let player = manager.getPlayer(context.guildId);

  if (player && player.voiceChannelId !== voiceChannelId) {
    if (isBusy(player)) {
      throw new UserError(
        '🎧 Ya estoy reproduciendo en otro canal de voz. Únete a ese canal o espera a que termine.',
      );
    }
    // Idle in another channel: it is free to move.
    await player.destroy('Moved to another voice channel');
    player = undefined;
  }

  const found = await findTracks(query, context.userId);

  const active = player ? isBusy(player) : false;
  const waiting = player?.queue.tracks.length ?? 0;
  const room = MAX_QUEUE_SIZE - waiting;
  if (room <= 0) {
    throw new UserError(
      `📚 La cola está llena (${MAX_QUEUE_SIZE} canciones). Espera a que avance.`,
    );
  }
  const tracks = found.tracks.slice(0, room);

  player ??= manager.createPlayer({
    guildId: context.guildId,
    voiceChannelId,
    textChannelId: context.textChannelId,
    selfDeaf: true,
    volume: DEFAULT_VOLUME,
  });
  player.textChannelId = context.textChannelId;
  cancelIdleLeave(context.guildId);

  if (!player.connected) await player.connect();
  await player.queue.add(tracks);
  if (!player.playing && !player.paused) await player.play();

  return {
    kind: found.kind,
    first: toMusicTrack(found.first),
    added: tracks.length,
    playlistName: found.playlistName,
    totalDurationMs: tracks.reduce(
      (sum, track) => sum + track.info.duration,
      0,
    ),
    queuePosition: active ? waiting + 1 : 0,
  };
}

/**
 * @param guildId - The server.
 * @returns The song that plays now, how far it is and the state of the player.
 * @throws {UserError} When nothing is playing.
 */
export function getNowPlaying(guildId: string): NowPlayingData {
  const player = getLavalink().getPlayer(guildId);
  if (!player) throw new UserError(NOTHING_PLAYING);

  return nowPlayingOf(player);
}

/**
 * @param guildId - The server.
 * @param page - Page to show, from 1 (a page past the end shows the last one).
 * @returns The song that plays now and one page of the songs waiting.
 * @throws {UserError} When nothing is playing.
 */
export function getQueue(guildId: string, page = 1): QueuePage {
  const player = getLavalink().getPlayer(guildId);
  const current = player?.queue.current;
  if (!player || !current) throw new UserError(NOTHING_PLAYING);

  const waiting = player.queue.tracks;
  const pages = Math.max(1, Math.ceil(waiting.length / QUEUE_PAGE_SIZE));
  const shown = Math.min(Math.max(1, page), pages);
  const start = (shown - 1) * QUEUE_PAGE_SIZE;

  return {
    current: toMusicTrack(current),
    tracks: waiting
      .slice(start, start + QUEUE_PAGE_SIZE)
      .map((track, index) => ({
        position: start + index + 1,
        track: toMusicTrack(track),
      })),
    page: shown,
    pages,
    total: waiting.length,
    totalDurationMs: player.queue.utils.totalDuration(),
    loop: player.repeatMode,
  };
}

/**
 * Pauses the music.
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays, the user is elsewhere or it is already paused.
 */
export async function pauseMusic(context: MusicContext): Promise<void> {
  const player = controlledPlayer(context);
  if (player.paused) throw new UserError('⏸️ Ya está en pausa.');

  await player.pause();
}

/**
 * Resumes the music.
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays, the user is elsewhere or it is not paused.
 */
export async function resumeMusic(context: MusicContext): Promise<void> {
  const player = controlledPlayer(context);
  if (!player.paused) throw new UserError('▶️ Ya está sonando.');

  await player.resume();
}

/**
 * Pauses the music, or resumes it when it was paused (the button of the player).
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function togglePause(context: MusicContext): Promise<void> {
  const player = controlledPlayer(context);

  await (player.paused ? player.resume() : player.pause());
}

/**
 * Skips the song that plays; on the last one, stops.
 *
 * @param context - Who asks.
 * @returns The song skipped and the one that follows.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function skipMusic(context: MusicContext): Promise<SkipResult> {
  const player = controlledPlayer(context);
  const current = player.queue.current;
  if (!current) throw new UserError(NOTHING_PLAYING);

  const [next] = player.queue.tracks;
  if (next) {
    await player.skip();
  } else {
    await player.stopPlaying(true, false);
    scheduleIdleLeave(context.guildId);
  }

  return {
    skipped: toMusicTrack(current),
    next: next ? toMusicTrack(next) : undefined,
  };
}

/**
 * Stops the music and clears the queue. The bot stays in the voice channel for a while.
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function stopMusic(context: MusicContext): Promise<void> {
  const player = controlledPlayer(context);

  await player.stopPlaying(true, false);
  scheduleIdleLeave(context.guildId);
}

/**
 * Sets the volume.
 *
 * @param context - Who asks.
 * @param volume - Percent, 1 to 100.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function setMusicVolume(
  context: MusicContext,
  volume: number,
): Promise<void> {
  await controlledPlayer(context).setVolume(volume);
}

/**
 * Sets how the queue repeats.
 *
 * @param context - Who asks.
 * @param mode - Off, repeat the song or repeat the whole queue.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function setLoopMode(
  context: MusicContext,
  mode: LoopMode,
): Promise<void> {
  await controlledPlayer(context).setRepeatMode(mode);
}

/**
 * Goes to the next loop mode (the button of the player).
 *
 * @param context - Who asks.
 * @returns The new mode.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function cycleLoopMode(context: MusicContext): Promise<LoopMode> {
  const player = controlledPlayer(context);
  const mode = NEXT_LOOP_MODE[player.repeatMode];

  await player.setRepeatMode(mode);
  return mode;
}

/**
 * Shuffles the songs waiting in the queue.
 *
 * @param context - Who asks.
 * @returns How many songs were shuffled.
 * @throws {UserError} When nothing plays, the user is elsewhere or there are fewer than two songs.
 */
export async function shuffleQueue(context: MusicContext): Promise<number> {
  const player = controlledPlayer(context);
  if (player.queue.tracks.length < 2) {
    throw new UserError(
      '🔀 Necesito al menos dos canciones en la cola para mezclarla.',
    );
  }

  return player.queue.shuffle();
}

/**
 * Takes a song out of the queue.
 *
 * @param context - Who asks.
 * @param position - Place in the queue, from 1 (the first song waiting).
 * @returns The song removed.
 * @throws {UserError} When nothing plays, the user is elsewhere or there is no song at that place.
 */
export async function removeFromQueue(
  context: MusicContext,
  position: number,
): Promise<MusicTrack> {
  const player = controlledPlayer(context);
  const track = player.queue.tracks[position - 1];
  if (!track) {
    throw new UserError(
      `🔢 No hay ninguna canción en la posición ${position}. Mira /queue para ver los números.`,
    );
  }

  await player.queue.splice(position - 1, 1);
  return toMusicTrack(track);
}

/**
 * Leaves the voice channel and forgets the queue.
 *
 * @param context - Who asks.
 * @throws {UserError} When the bot is not in a voice channel there, or the user is elsewhere.
 */
export async function leaveVoice(context: MusicContext): Promise<void> {
  const player = controlledPlayer(context);

  await player.destroy('Left by command');
}

/**
 * Makes the bot leave in a while, unless someone plays something or comes back first.
 *
 * @param guildId - The server.
 */
export function scheduleIdleLeave(guildId: string): void {
  if (idleTimers.has(guildId)) return;

  const timer = setTimeout(() => {
    idleTimers.delete(guildId);
    peekLavalink()
      ?.getPlayer(guildId)
      ?.destroy('Idle')
      .catch((error: unknown) => {
        logger.error(`Could not leave the voice channel of ${guildId}`, error);
      });
  }, config.MUSIC_IDLE_MINUTES * MS_PER_MINUTE);
  // The timer alone must never keep the process alive.
  timer.unref();
  idleTimers.set(guildId, timer);
}

/**
 * Cancels the wait of {@link scheduleIdleLeave}.
 *
 * @param guildId - The server.
 */
export function cancelIdleLeave(guildId: string): void {
  clearTimeout(idleTimers.get(guildId));
  idleTimers.delete(guildId);
}

/**
 * Reacts to somebody entering or leaving a voice channel: the bot leaves after a while when
 * the channel it plays in has no people left, and stays when someone comes back.
 *
 * @param guildId - The server.
 * @param channelId - The voice channel that changed.
 * @param listeners - People in it now (bots do not count).
 */
export function watchVoiceChannel(
  guildId: string,
  channelId: string,
  listeners: number,
): void {
  const player = peekLavalink()?.getPlayer(guildId);
  if (player?.voiceChannelId !== channelId) return;

  if (listeners === 0) scheduleIdleLeave(guildId);
  else cancelIdleLeave(guildId);
}

/**
 * Suggests songs while the user types in `/play`. It never throws: Discord only waits a few
 * seconds and an autocomplete cannot show an error, so any failure means no suggestions.
 *
 * @param text - What the user has typed so far.
 * @param userId - Who is typing.
 * @returns Up to ten choices.
 */
export async function searchSuggestions(
  text: string,
  userId: string,
): Promise<MusicSuggestion[]> {
  const query = text.trim();
  if (query.length < MIN_SUGGESTION_LENGTH) return [];

  if (LINK_PATTERN.test(query)) {
    return query.length <= MAX_CHOICE_LENGTH
      ? [{ name: query, value: query }]
      : [];
  }

  const manager = peekLavalink();
  if (!manager?.useable) return [];

  try {
    const tracks = await cached(
      `music:suggestions:${normalizeText(query).split(/\s+/).join(' ')}`,
      SUGGESTION_TTL_MS,
      async () => {
        const result = await pickNode(manager).search(
          { query, source: DEFAULT_SEARCH_PLATFORM },
          userId,
        );
        return result.tracks.slice(0, MAX_SUGGESTIONS).map(toMusicTrack);
      },
    );

    return tracks.map(track => ({
      name: shorten(`${track.title} — ${track.author}`, MAX_CHOICE_LENGTH),
      value:
        track.url && track.url.length <= MAX_CHOICE_LENGTH
          ? track.url
          : shorten(`${track.title} ${track.author}`, MAX_CHOICE_LENGTH),
    }));
  } catch (error) {
    logger.warn('Could not suggest songs', error);
    return [];
  }
}
