/** A song saved in a playlist or in the history. */
export interface SavedTrack {
  title: string;
  author: string;
  /** Page of the song, used to find it again. */
  uri: string | undefined;
  durationMs: number;
}

/** A saved playlist, as `/playlist list` shows it. */
export interface PlaylistSummary {
  id: number;
  name: string;
  trackCount: number;
}

/** A saved playlist with its songs. */
export interface Playlist {
  id: number;
  name: string;
  tracks: SavedTrack[];
}

/** A song that a server played. */
export interface PlayedTrack extends SavedTrack {
  requesterId: string | undefined;
  /** ISO timestamp. */
  playedAt: string;
}

/** Playlists of each user and history of each server. */
export interface MusicStore {
  /** Saves the playlist, replacing the one that has the same name. @returns Whether it replaced one. */
  savePlaylist(userId: string, name: string, tracks: SavedTrack[]): boolean;
  getPlaylist(userId: string, name: string): Playlist | undefined;
  listPlaylists(userId: string): PlaylistSummary[];
  /** @returns Whether the playlist existed. */
  deletePlaylist(userId: string, name: string): boolean;
  /** Remembers a song that started playing; only the latest ones are kept. */
  addHistory(guildId: string, track: PlayedTrackInput): void;
  /** @returns The latest songs, newest first. */
  recentHistory(guildId: string, limit: number): PlayedTrack[];
}

/** What is stored of a song that started playing. */
export type PlayedTrackInput = SavedTrack & {
  requesterId: string | undefined;
};

/** A song of `playlist_tracks` or `play_history`, as SQLite returns it. */
export interface TrackRow {
  title: string;
  /** Artist or channel. */
  author: string;
  /** Link of the song; `null` when it has none. */
  uri: string | null;
  /** Length in milliseconds (`0` when it is not known). */
  duration_ms: number;
}
