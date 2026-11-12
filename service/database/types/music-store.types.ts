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

/** A saved playlist with how many songs it has, as SQLite returns it. */
export interface PlaylistDbRow {
  /** Id of the playlist. */
  id: number;
  /** Name the person gave it. */
  name: string;
  /** Songs it has. */
  track_count: number;
}

/** The id of a saved playlist, as SQLite returns it. */
export interface PlaylistIdDbRow {
  /** Id of the playlist. */
  id: number;
}

/** A saved playlist without its songs, as SQLite returns it. */
export interface PlaylistNameDbRow extends PlaylistIdDbRow {
  /** Name the person gave it. */
  name: string;
}

/** A song of `play_history`, as SQLite returns it. */
export interface PlayedTrackDbRow extends TrackRow {
  /** Who asked for it; `null` when it is not known. */
  requester_id: string | null;
  /** When it played, as SQLite writes dates. */
  played_at: string;
}
