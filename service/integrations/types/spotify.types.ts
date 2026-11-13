/** Lists of songs of Spotify that the bot reads from the embedded player. */
export enum SpotifyCollectionKind {
  Album = 'album',
  Playlist = 'playlist',
}

/** One song of a Spotify album or playlist. */
export interface SpotifyEmbedTrack {
  /** Title of the song. */
  title: string;
  /** Artists, as Spotify writes them (`Slayer`, `Daft Punk, Pharrell Williams`). */
  artist?: string;
  /** Duration of the song in milliseconds. */
  durationMs?: number;
  /** Page of the song on Spotify, which Lavalink can play by itself. */
  url?: string;
}

/** A Spotify album or playlist, as its embedded player shows it. */
export interface SpotifyCollection {
  /** Name of the album or playlist, when Spotify sends it. */
  name?: string;
  /** The songs in order; the embedded player shows about the first 100. */
  tracks: SpotifyEmbedTrack[];
}
