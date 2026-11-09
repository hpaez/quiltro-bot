/** A video of YouTube, with what is needed to find it again by searching. */
export interface YoutubeVideo {
  /** The 11 characters after `watch?v=`. */
  id: string;
  title: string;
  /** Channel that uploaded it. */
  channel: string | undefined;
  durationMs: number | undefined;
}

/** A YouTube playlist, as its public page shows it. */
export interface YoutubePlaylist {
  name: string | undefined;
  /** The videos in order; the page shows about the first 100. */
  videos: YoutubeVideo[];
}

/** What YouTube tells about a video without loading it. */
export interface YoutubeVideoInfo {
  title: string;
  channel: string | undefined;
}
