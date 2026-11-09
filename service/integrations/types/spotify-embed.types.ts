/** Lists of songs of Spotify that the bot reads from the embedded player. */
export type SpotifyCollectionKind = 'album' | 'playlist';

/** One song of a Spotify album or playlist. */
export interface SpotifyEmbedTrack {
  title: string;
  /** Artists, as Spotify writes them (`Slayer`, `Daft Punk, Pharrell Williams`). */
  artist: string | undefined;
  durationMs: number | undefined;
  /** Page of the song on Spotify, which Lavalink can play by itself. */
  url: string | undefined;
}

/** A Spotify album or playlist, as its embedded player shows it. */
export interface SpotifyCollection {
  name: string | undefined;
  /** The songs in order; the embedded player shows about the first 100. */
  tracks: SpotifyEmbedTrack[];
}
