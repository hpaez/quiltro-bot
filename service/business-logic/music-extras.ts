import type { Track, UnresolvedTrack } from 'lavalink-client';
import { getMusicStore } from '../database';
import { formatDuration } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { getLavalink } from '../integrations/lavalink';
import { findLyrics } from './lyrics';
import { getMusicSettings, updateMusicSettings } from './music-access';
import {
  applySponsorBlock,
  controlledPlayer,
  playingPlayer,
  playSaved,
  toMusicTrack,
} from './music';
import type { LyricsResult } from './types/lyrics.types';
import type {
  HistoryEntry,
  LoadedPlaylistResult,
  MusicContext,
  MusicTrack,
  SavedPlaylistResult,
} from './types/music.types';
import type { PlaylistSummary } from '../database/types/music-store.types';
import type { Playlist } from '../database/types/music-store.types';

/** Playlists each user may keep. */
export const MAX_PLAYLISTS = 25;
/** Songs a playlist keeps. */
export const MAX_PLAYLIST_SONGS = 200;
const MAX_NAME_LENGTH = 40;
const HISTORY_PAGE = 10;
const AUTOCOMPLETE_LIMIT = 25;

/** Filters that change how the music sounds. */
export const MUSIC_FILTERS = [
  'off',
  'bassboost',
  'nightcore',
  'vaporwave',
  '8d',
  'karaoke',
] as const;
export type MusicFilter = (typeof MUSIC_FILTERS)[number];

/**
 * Moves the song that plays to another place.
 *
 * @param context - Who asks.
 * @param positionMs - Where to go, in milliseconds.
 * @returns The song and the place it went to.
 * @throws {UserError} When nothing plays, the song cannot be moved or the place is past its end.
 */
export async function seekMusic(
  context: MusicContext,
  positionMs: number,
): Promise<{ track: MusicTrack; positionMs: number }> {
  const player = playingPlayer(context);
  const current = player.queue.current!;

  if (current.info.isStream || !current.info.isSeekable) {
    throw new UserError(
      '⏩ A esta canción no se le puede cambiar la posición.',
    );
  }
  if (positionMs >= current.info.duration) {
    throw new UserError(
      `⏩ Esa posición pasa del final de la canción (dura ${formatDuration(current.info.duration)}).`,
    );
  }

  await player.seek(positionMs);
  return { track: toMusicTrack(current), positionMs };
}

/**
 * Goes back to the song that played before; the one that was playing waits next in the queue.
 *
 * @param context - Who asks.
 * @returns The song that plays now.
 * @throws {UserError} When nothing plays there, or there is no previous song.
 */
export async function previousMusic(
  context: MusicContext,
): Promise<MusicTrack> {
  const player = controlledPlayer(context);
  const previous = await player.queue.shiftPrevious();
  if (!previous) throw new UserError('⏮️ No hay ninguna canción anterior.');

  const current = player.queue.current;
  if (current) await player.queue.splice(0, 0, current);
  await player.play({ clientTrack: previous });

  return toMusicTrack(previous);
}

/**
 * Changes how the music sounds. Only one filter is active at a time.
 *
 * @param context - Who asks.
 * @param filter - The filter, or `off` to remove it.
 * @throws {UserError} When nothing plays there.
 */
export async function setMusicFilter(
  context: MusicContext,
  filter: MusicFilter,
): Promise<void> {
  const { filterManager } = controlledPlayer(context);

  await filterManager.resetFilters();
  switch (filter) {
    case 'off':
      return;
    case 'bassboost':
      await filterManager.setEQPreset('BassboostMedium');
      return;
    case 'nightcore':
      await filterManager.toggleNightcore();
      return;
    case 'vaporwave':
      await filterManager.toggleVaporwave();
      return;
    case '8d':
      await filterManager.toggleRotation();
      return;
    case 'karaoke':
      await filterManager.toggleKaraoke();
  }
}

/**
 * Turns the skipping of the parts of a video that are not music on or off, for the server.
 *
 * @param context - Who asks.
 * @param enabled - The new value.
 */
export async function setSponsorBlock(
  context: MusicContext,
  enabled: boolean,
): Promise<void> {
  updateMusicSettings(context.guildId, { sponsorBlock: enabled });

  const player = getLavalink().getPlayer(context.guildId);
  if (!player) return;
  if (enabled) await applySponsorBlock(player);
  else await player.setSponsorBlock([]).catch(() => undefined);
}

/**
 * Looks for the lyrics of the song that plays, or of what the user writes.
 *
 * @param context - Who asks.
 * @param text - What to search, or `undefined` for the song that plays.
 * @returns The lyrics.
 * @throws {UserError} When nothing plays and no text was given.
 * @throws {NotFoundError} When no lyrics are found.
 */
export function lyricsOf(
  context: MusicContext,
  text: string | undefined,
): Promise<LyricsResult> {
  if (text) return findLyrics({ text });

  const current = getLavalink().getPlayer(context.guildId)?.queue.current;
  if (!current) {
    throw new UserError(
      '📝 No hay nada sonando. Escribe el nombre de la canción para buscar su letra.',
    );
  }

  return findLyrics({ title: current.info.title, author: current.info.author });
}

/**
 * Remembers a song that started playing.
 *
 * @param guildId - The server.
 * @param track - The song.
 */
export function recordHistory(
  guildId: string,
  track: Track | UnresolvedTrack,
): void {
  const song = toMusicTrack(track);

  getMusicStore().addHistory(guildId, {
    title: song.title,
    author: song.author,
    uri: song.url,
    durationMs: song.durationMs,
    requesterId: song.requesterId,
  });
}

/**
 * @param guildId - The server.
 * @returns The songs it played lately, newest first.
 */
export function getHistory(guildId: string): HistoryEntry[] {
  return getMusicStore()
    .recentHistory(guildId, HISTORY_PAGE)
    .map(entry => ({
      track: {
        title: entry.title,
        author: entry.author,
        url: entry.uri,
        durationMs: entry.durationMs,
        artworkUrl: undefined,
        isStream: false,
        requesterId: entry.requesterId,
      },
      requesterId: entry.requesterId,
      playedAt: entry.playedAt,
    }));
}

/**
 * @param name - What the user typed.
 * @returns The name without extra spaces.
 * @throws {UserError} When it is empty or too long.
 */
function cleanPlaylistName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > MAX_NAME_LENGTH) {
    throw new UserError(
      `🏷️ El nombre de la playlist debe tener entre 1 y ${MAX_NAME_LENGTH} caracteres.`,
    );
  }

  return clean;
}

/**
 * Saves what plays now and what waits in the queue as a playlist of the user.
 *
 * @param context - Who asks.
 * @param name - Name of the playlist; one with the same name is replaced.
 * @returns What was saved.
 * @throws {UserError} When nothing plays, the name is not valid or the user has too many playlists.
 */
export function saveQueueAsPlaylist(
  context: MusicContext,
  name: string,
): SavedPlaylistResult {
  const clean = cleanPlaylistName(name);
  const queue = getLavalink().getPlayer(context.guildId)?.queue;
  if (!queue?.current) {
    throw new UserError('💾 No hay nada sonando que pueda guardar.');
  }

  const store = getMusicStore();
  if (
    !store.getPlaylist(context.userId, clean) &&
    store.listPlaylists(context.userId).length >= MAX_PLAYLISTS
  ) {
    throw new UserError(
      `💾 Ya tienes ${MAX_PLAYLISTS} playlists. Borra alguna con /playlist delete.`,
    );
  }

  const tracks = [queue.current, ...queue.tracks]
    .slice(0, MAX_PLAYLIST_SONGS)
    .map(toMusicTrack)
    .map(song => ({
      title: song.title,
      author: song.author,
      uri: song.url,
      durationMs: song.durationMs,
    }));
  const replaced = store.savePlaylist(context.userId, clean, tracks);

  return { name: clean, songs: tracks.length, replaced };
}

/**
 * @param userId - The user.
 * @param name - Name of the playlist.
 * @returns The playlist.
 * @throws {NotFoundError} When the user has none with that name.
 */
function ownedPlaylist(userId: string, name: string): Playlist {
  const playlist = getMusicStore().getPlaylist(userId, name.trim());
  if (!playlist) {
    throw new NotFoundError(
      `🔍 No tienes ninguna playlist llamada «${name.trim()}». Mira /playlist list.`,
    );
  }

  return playlist;
}

/**
 * Plays a saved playlist of the user.
 *
 * @param context - Who asks.
 * @param name - Name of the playlist.
 * @returns What was added to the queue.
 * @throws {NotFoundError} When the user has none with that name, or it is empty.
 * @throws {UserError} When the user is not in a voice channel.
 */
export async function loadPlaylist(
  context: MusicContext,
  name: string,
): Promise<LoadedPlaylistResult> {
  const playlist = ownedPlaylist(context.userId, name);

  const result = await playSaved(
    context,
    playlist.name,
    playlist.tracks.map(song => ({
      title: song.title,
      author: song.author,
      duration: song.durationMs,
      uri: song.uri,
    })),
  );

  return { ...result, name: playlist.name };
}

/**
 * @param userId - The user.
 * @returns Their playlists, by name.
 */
export const listPlaylists = (userId: string): PlaylistSummary[] =>
  getMusicStore().listPlaylists(userId);

/**
 * @param userId - The user.
 * @param name - Name of the playlist.
 * @returns The playlist with its songs.
 * @throws {NotFoundError} When the user has none with that name.
 */
export const showPlaylist = (userId: string, name: string): Playlist =>
  ownedPlaylist(userId, name);

/**
 * Deletes a playlist of the user.
 *
 * @param userId - The user.
 * @param name - Name of the playlist.
 * @returns The name it had.
 * @throws {NotFoundError} When the user has none with that name.
 */
export function removePlaylist(userId: string, name: string): string {
  const playlist = ownedPlaylist(userId, name);
  getMusicStore().deletePlaylist(userId, playlist.name);

  return playlist.name;
}

/**
 * Suggests the playlists of the user while they type a name.
 *
 * @param userId - The user.
 * @param typed - What they typed so far.
 * @returns Up to 25 names that contain it.
 */
export function playlistNames(userId: string, typed: string): string[] {
  const text = typed.trim().toLowerCase();

  return listPlaylists(userId)
    .map(playlist => playlist.name)
    .filter(name => name.toLowerCase().includes(text))
    .slice(0, AUTOCOMPLETE_LIMIT);
}

/**
 * @param guildId - The server.
 * @returns Who may control its music and the other settings.
 */
export const musicSettingsOf = getMusicSettings;
