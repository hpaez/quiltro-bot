import type {
  LavalinkNode,
  Player,
  Track,
  UnresolvedQuery,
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
import { getSpotifyCollection } from '../integrations/spotify';
import {
  getYoutubePlaylist,
  getYoutubeVideoInfo,
} from '../integrations/youtube';
import { assertMayControl, decideSkip, getMusicSettings } from './music-access';
import type {
  MusicContext,
  MusicSuggestion,
  MusicTrack,
  NowPlayingData,
  PlayResult,
  QueuePage,
  SkipResult,
} from './types/music.types';
import { LeaveReason, LoopMode, PlayKind } from './types/music.types';
import type {
  FoundTracks,
  ReadableLink,
  SpotifyLink,
} from './types/music.types';
import { SpotifyCollectionKind } from '../integrations/types/spotify.types';
import { t } from '../i18n/i18n';

const DEFAULT_VOLUME = 100;
const MAX_QUEUE_SIZE = 500;
export const QUEUE_PAGE_SIZE = 10;

const MIN_SUGGESTION_LENGTH = 2;
const MAX_SUGGESTIONS = 10;
const SUGGESTION_TTL_MS = 60_000;
const MAX_CHOICE_LENGTH = 100;
const MS_PER_MINUTE = 60_000;
const LINK_PATTERN = /^https?:\/\//i;
const ALLOWED_LINK_HOSTS: readonly string[] = [
  'youtube.com',
  'youtu.be',
  'spotify.com',
  'spotify.link',
  'soundcloud.com',
  'bandcamp.com',
];
const SOURCE_BLOCKED_PATTERN = /sign in|not a bot|login/i;
const LIST_PAGE_SIZE = 100;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
const YOUTUBE_VIDEO_ID = /^[\w-]{11}$/;
const YOUTUBE_LIST_ID = /^[\w-]{10,}$/;

const NEXT_LOOP_MODE: Record<LoopMode, LoopMode> = {
  off: LoopMode.Track,
  track: LoopMode.Queue,
  queue: LoopMode.Off,
};

const idleTimers = new Map<string, NodeJS.Timeout>();

/**
 * Turns a song of Lavalink into what the embeds need.
 *
 * @param track - A song, resolved or not.
 * @returns The song with plain values.
 */
export function toMusicTrack(track: Track | UnresolvedTrack): MusicTrack {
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
 * Checks that the user may know what the bot plays: they are in its voice channel, or they
 * can see and join it. Nothing is checked when the bot has no player in the server.
 *
 * @param context - Who asks.
 * @throws {UserError} When the bot plays in a voice channel the user has no access to.
 */
export function assertMayListen(context: MusicContext): void {
  const channelId = getLavalink().getPlayer(context.guildId)?.voiceChannelId;

  if (
    channelId &&
    channelId !== context.voiceChannelId &&
    !context.canListenIn?.(channelId)
  ) {
    throw new UserError(t({ id: 'music.noChannelAccess' }));
  }
}

/**
 * Finds the player of a server and checks that the user is in its voice channel,
 * which is what allows to control the music.
 *
 * @param context - Who asks.
 * @returns The player.
 * @throws {UserError} When nothing is playing there, or the user is somewhere else.
 */
export function controlledPlayer(
  context: MusicContext,
  checkDj = true,
): Player {
  const player = getLavalink().getPlayer(context.guildId);

  if (!player) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
  }
  if (context.voiceChannelId !== player.voiceChannelId) {
    throw new UserError(t({ id: 'music.notInMyChannel' }));
  }
  if (checkDj) {
    assertMayControl(context);
  }

  return player;
}

/**
 * Like {@link controlledPlayer}, but also needs a song: after `/stop` the bot stays in the
 * channel with an empty player, and there is nothing to pause or resume.
 *
 * @param context - Who asks.
 * @returns The player.
 * @throws {UserError} When no song is playing, or the user is somewhere else.
 */
export function playingPlayer(context: MusicContext): Player {
  const player = controlledPlayer(context);
  if (!player.queue.current) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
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
  if (!current) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
  }

  return {
    track: toMusicTrack(current),
    positionMs: player.position,
    paused: player.paused,
    volume: player.volume,
    loop: player.repeatMode as LoopMode,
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
    throw new UpstreamError(t({ id: 'errors.lavalink.unavailable' }));
  }

  return node;
}

/**
 * Tells whether a link points to one of the sites that can be played.
 *
 * @param query - A text that starts with `http://` or `https://`.
 * @returns `true` when its host is one of {@link ALLOWED_LINK_HOSTS} or a subdomain of one.
 */
export function isAllowedLink(query: string): boolean {
  let host: string;
  try {
    host = new URL(query.trim()).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return false;
  }
  return ALLOWED_LINK_HOSTS.some(
    allowed => host === allowed || host.endsWith(`.${allowed}`),
  );
}

/**
 * Recognizes the links that the bot reads by itself: Spotify albums and playlists (the Web
 * API no longer gives them), and YouTube playlists and videos (YouTube refuses to load them
 * from a datacenter).
 *
 * @param url - The link, already checked by {@link isAllowedLink}.
 * @returns The kind of link and its id, or `undefined` for anything else.
 */
function readLink(url: URL): ReadableLink | undefined {
  const host = url.hostname.replace(/^(?:www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'open.spotify.com') {
    const index = parts.findIndex(
      part => part === 'album' || part === 'playlist',
    );
    const id = parts[index + 1];
    if (index < 0 || !id || !SPOTIFY_ID.test(id)) {
      return undefined;
    }
    return {
      kind: 'spotify',
      collection:
        parts[index] === 'album'
          ? SpotifyCollectionKind.Album
          : SpotifyCollectionKind.Playlist,
      id,
    };
  }

  if (host === 'youtube.com') {
    const list = url.searchParams.get('list');
    if (parts[0] === 'playlist') {
      return list && YOUTUBE_LIST_ID.test(list)
        ? { kind: 'youtube-playlist', id: list }
        : undefined;
    }
    const id =
      parts[0] === 'watch'
        ? url.searchParams.get('v')
        : parts[0] === 'shorts'
          ? parts[1]
          : undefined;
    return id && YOUTUBE_VIDEO_ID.test(id)
      ? { kind: 'youtube-video', id }
      : undefined;
  }

  if (host === 'youtu.be') {
    const [id] = parts;
    return id && YOUTUBE_VIDEO_ID.test(id)
      ? { kind: 'youtube-video', id }
      : undefined;
  }

  return undefined;
}

/**
 * @param query - What was being loaded.
 * @param reason - What Lavalink answered.
 * @returns The error that tells the user why it could not be loaded.
 */
function loadFailure(query: string, reason: string): UpstreamError {
  logger.warn(`Lavalink could not load "${query}"`, reason);
  return new UpstreamError(
    SOURCE_BLOCKED_PATTERN.test(reason)
      ? t({ id: 'music.youtubeBlocked' })
      : t({ id: 'music.loadFailed' }),
  );
}

/**
 * Turns a list that the bot read by itself into songs for the queue. They stay unresolved:
 * each one is searched when its turn comes, so a long list is added at once.
 *
 * @param name - Name of the list.
 * @param songs - Its songs.
 * @param userId - Who asks, kept as the requester of the songs.
 * @returns The songs.
 * @throws {NotFoundError} When the list has no songs.
 */
function listOf(
  name: string,
  songs: UnresolvedQuery[],
  userId: string,
): FoundTracks {
  const { utils } = getLavalink();
  const tracks = songs.map(song => utils.buildUnresolvedTrack(song, userId));
  const [first] = tracks;
  if (!first) {
    throw new NotFoundError(t({ id: 'music.emptyList' }));
  }

  return {
    first,
    tracks,
    kind: PlayKind.Playlist,
    playlistName: name,
    truncated: tracks.length >= LIST_PAGE_SIZE,
  };
}

/**
 * Reads a Spotify album or playlist from the embedded player of Spotify. Each song keeps its
 * Spotify link, which Lavalink plays by itself (Spotify → ISRC → YouTube).
 *
 * @param link - The album or playlist.
 * @param userId - Who asks.
 * @returns Its songs.
 * @throws {UpstreamError} When Spotify fails.
 * @throws {NotFoundError} When it has no songs.
 */
async function spotifyList(
  link: SpotifyLink,
  userId: string,
): Promise<FoundTracks> {
  const collection = await getSpotifyCollection(link.collection, link.id);

  return listOf(
    collection.name ??
      (link.collection === SpotifyCollectionKind.Album
        ? t({ id: 'music.spotifyAlbum' })
        : t({ id: 'music.spotifyPlaylist' })),
    collection.tracks.map(track => ({
      title: track.title,
      author: track.artist,
      duration: track.durationMs,
      uri: track.url,
    })),
    userId,
  );
}

/**
 * Reads a YouTube playlist from its public page. The videos have no link on purpose: loading
 * it is what YouTube refuses, so each one is searched by its title and channel.
 *
 * @param id - The value of `list=`.
 * @param userId - Who asks.
 * @returns Its videos.
 * @throws {UpstreamError} When YouTube fails.
 * @throws {NotFoundError} When it has no videos.
 */
async function youtubePlaylist(
  id: string,
  userId: string,
): Promise<FoundTracks> {
  const playlist = await getYoutubePlaylist(id);

  return listOf(
    playlist.name ?? t({ id: 'music.youtubePlaylist' }),
    playlist.videos.map(video => ({
      title: video.title,
      author: video.channel,
      duration: video.durationMs,
      artworkUrl: `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    })),
    userId,
  );
}

/**
 * Plays a YouTube video that Lavalink could not load: asks YouTube its title and searches
 * it, preferring the result that is the same video.
 *
 * @param node - The Lavalink server.
 * @param id - The 11 characters after `watch?v=`.
 * @param userId - Who asks.
 * @returns The song.
 * @throws {UpstreamError} When YouTube fails.
 * @throws {NotFoundError} When the search finds nothing.
 */
async function youtubeVideo(
  node: LavalinkNode,
  id: string,
  userId: string,
): Promise<FoundTracks> {
  const video = await getYoutubeVideoInfo(id);
  const result = await node.search(
    { query: video.title, source: DEFAULT_SEARCH_PLATFORM },
    userId,
  );
  if (result.loadType === 'error') {
    throw loadFailure(video.title, result.exception?.message ?? '');
  }

  const match =
    result.tracks.find(track => track.info.identifier === id) ??
    result.tracks[0];
  if (!match) {
    throw new NotFoundError(
      t({
        id: 'music.notFoundOnYoutube',
        params: { title: shorten(video.title, 80) },
      }),
    );
  }

  logger.info(`YouTube video ${id} was played through a search`);
  return {
    first: match,
    tracks: [match],
    kind: PlayKind.Track,
    playlistName: undefined,
    truncated: false,
  };
}

/**
 * Reads a link the user wrote, refusing the sites that cannot be played.
 *
 * @param query - A text that starts with `http://` or `https://`.
 * @returns The kind of link and its id, or `undefined` when Lavalink loads it as it is.
 * @throws {UserError} When it is not a link of a site that can be played.
 */
function readAllowedLink(query: string): ReadableLink | undefined {
  if (!isAllowedLink(query)) {
    throw new UserError(t({ id: 'music.unsupportedLink' }));
  }
  return readLink(new URL(query.trim()));
}

/**
 * Finds the songs behind a link or a name: Lavalink loads most of them, and the bot reads by
 * itself the links that Lavalink cannot load from the server.
 *
 * @param query - A link (YouTube, Spotify, SoundCloud...) or what to search for.
 * @param userId - Who asks, kept as the requester of the songs.
 * @returns The songs, and the name of the playlist when it is one.
 * @throws {NotFoundError} When nothing matches.
 * @throws {UpstreamError} When the source refuses or fails.
 * @throws {UserError} When it is a link of a site that cannot be played.
 */
async function findTracks(query: string, userId: string): Promise<FoundTracks> {
  const link = LINK_PATTERN.test(query) ? readAllowedLink(query) : undefined;
  const node = pickNode(getLavalink());

  if (link?.kind === 'spotify') {
    return spotifyList(link, userId);
  }
  if (link?.kind === 'youtube-playlist') {
    return youtubePlaylist(link.id, userId);
  }

  const result = await node.search({ query }, userId);

  if (result.loadType === 'error') {
    if (link?.kind === 'youtube-video') {
      return youtubeVideo(node, link.id, userId);
    }
    throw loadFailure(query, result.exception?.message ?? '');
  }

  const [first] = result.tracks;
  if (result.loadType === 'empty' || !first) {
    throw new NotFoundError(
      t({ id: 'music.nothingFound', params: { query: shorten(query, 80) } }),
    );
  }

  if (result.loadType === 'playlist') {
    return {
      first,
      tracks: result.tracks,
      kind: PlayKind.Playlist,
      playlistName: result.playlist?.name,
      truncated: false,
    };
  }

  return {
    first,
    tracks: [first],
    kind: PlayKind.Track,
    playlistName: undefined,
    truncated: false,
  };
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
export const playMusic = (
  context: MusicContext,
  query: string,
): Promise<PlayResult> =>
  playFrom(context, () => findTracks(query, context.userId));

/**
 * Plays the songs of a saved playlist: they are searched one by one when their turn comes.
 *
 * @param context - Who asks, and from where.
 * @param name - Name of the playlist.
 * @param songs - Its songs.
 * @returns What was added and where.
 * @throws {UserError} When the user is not in a voice channel, or the bot plays in another one.
 * @throws {NotFoundError} When the playlist has no songs.
 */
export const playSaved = (
  context: MusicContext,
  name: string,
  songs: UnresolvedQuery[],
): Promise<PlayResult> =>
  playFrom(context, () => Promise.resolve(listOf(name, songs, context.userId)));

/**
 * Joins the voice channel of the user, adds the songs that `load` finds to the queue and
 * starts playing when nothing was.
 *
 * @param context - Who asks, and from where.
 * @param load - Finds the songs, once it is known that the bot can play for the user.
 * @returns What was added and where.
 * @throws {UserError} When the user is not in a voice channel, or the bot plays in another one.
 */
async function playFrom(
  context: MusicContext,
  load: () => Promise<FoundTracks>,
): Promise<PlayResult> {
  const { voiceChannelId } = context;
  if (!voiceChannelId) {
    throw new UserError(t({ id: 'music.joinVoiceFirst' }));
  }

  const manager = getLavalink();
  let player = manager.getPlayer(context.guildId);

  if (player && player.voiceChannelId !== voiceChannelId) {
    if (isBusy(player)) {
      throw new UserError(t({ id: 'music.busyElsewhere' }));
    }
    await player.destroy('Moved to another voice channel');
    player = undefined;
  }

  const found = await load();

  const active = player ? isBusy(player) : false;
  const waiting = player?.queue.tracks.length ?? 0;
  const room = MAX_QUEUE_SIZE - waiting;
  if (room <= 0) {
    throw new UserError(
      t({ id: 'music.queueFull', params: { max: MAX_QUEUE_SIZE } }),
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

  if (!player.connected) {
    await player.connect();
  }
  await applySponsorBlock(player);
  await player.queue.add(tracks);
  if (!player.playing && !player.paused) {
    await player.play();
  }

  return {
    kind: found.kind,
    first: toMusicTrack(found.first),
    added: tracks.length,
    playlistName: found.playlistName,
    totalDurationMs: tracks.reduce(
      (sum, track) => sum + (track.info.duration ?? 0),
      0,
    ),
    queuePosition: active ? waiting + 1 : 0,
    truncated: found.truncated,
  };
}

/**
 * @param guildId - The server.
 * @returns The song that plays now, how far it is and the state of the player.
 * @throws {UserError} When nothing is playing.
 */
export function getNowPlaying(guildId: string): NowPlayingData {
  const player = getLavalink().getPlayer(guildId);
  if (!player) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
  }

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
  if (!player || !current) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
  }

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
    loop: player.repeatMode as LoopMode,
  };
}

/**
 * Pauses the music.
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays, the user is elsewhere or it is already paused.
 */
export async function pauseMusic(context: MusicContext): Promise<void> {
  const player = playingPlayer(context);
  if (player.paused) {
    throw new UserError(t({ id: 'music.alreadyPaused' }));
  }

  await player.pause();
}

/**
 * Resumes the music.
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays, the user is elsewhere or it is not paused.
 */
export async function resumeMusic(context: MusicContext): Promise<void> {
  const player = playingPlayer(context);
  if (!player.paused) {
    throw new UserError(t({ id: 'music.alreadyPlaying' }));
  }

  await player.resume();
}

/**
 * Pauses the music, or resumes it when it was paused (the button of the player).
 *
 * @param context - Who asks.
 * @throws {UserError} When nothing plays or the user is elsewhere.
 */
export async function togglePause(context: MusicContext): Promise<void> {
  const player = playingPlayer(context);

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
  const player = controlledPlayer(context, false);
  const current = player.queue.current;
  if (!current) {
    throw new UserError(t({ id: 'music.nothingPlaying' }));
  }

  const decision = decideSkip(
    context,
    `${current.info.identifier}:${current.info.title}`,
    stringOf(current.requester),
  );
  if (!decision.allowed) {
    return {
      skipped: toMusicTrack(current),
      next: undefined,
      vote: { votes: decision.votes, needed: decision.needed },
    };
  }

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
    throw new UserError(t({ id: 'music.shuffleNeedsTwo' }));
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
      t({ id: 'music.noSongAtPosition', params: { position } }),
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
  if (idleTimers.has(guildId)) {
    return;
  }

  const timer = setTimeout(() => {
    idleTimers.delete(guildId);
    peekLavalink()
      ?.getPlayer(guildId)
      ?.destroy(LeaveReason.Alone)
      .catch((error: unknown) => {
        logger.error(`Could not leave the voice channel of ${guildId}`, error);
      });
  }, config.MUSIC_IDLE_MINUTES * MS_PER_MINUTE);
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
  if (player?.voiceChannelId !== channelId) {
    return;
  }

  if (listeners === 0) {
    scheduleIdleLeave(guildId);
  } else {
    cancelIdleLeave(guildId);
  }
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
  if (query.length < MIN_SUGGESTION_LENGTH) {
    return [];
  }

  if (LINK_PATTERN.test(query)) {
    return query.length <= MAX_CHOICE_LENGTH && isAllowedLink(query)
      ? [{ name: query, value: query }]
      : [];
  }

  const manager = peekLavalink();
  if (!manager?.useable) {
    return [];
  }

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

/**
 * Makes the player skip the parts of a video that are not music, when the server asked for it.
 * Without the SponsorBlock plugin in Lavalink it does nothing, because playing matters more.
 *
 * @param player - The player of the server.
 */
export async function applySponsorBlock(player: Player): Promise<void> {
  if (!getMusicSettings(player.guildId).sponsorBlock) {
    return;
  }

  try {
    await player.setSponsorBlock([...SKIPPED_SEGMENTS]);
  } catch (error) {
    logger.warn('Could not turn SponsorBlock on', error);
  }
}

const SKIPPED_SEGMENTS = [
  'sponsor',
  'selfpromo',
  'interaction',
  'intro',
  'outro',
  'music_offtopic',
] as const;
