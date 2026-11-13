/** A video of YouTube, with what is needed to find it again by searching. */
export interface YoutubeVideo {
  /** The 11 characters after `watch?v=`. */
  id: string;
  /** Title of the video. */
  title: string;
  /** Channel that uploaded it. */
  channel?: string;
  /** Length of the video, in milliseconds. */
  durationMs?: number;
}

/** A YouTube playlist, as its public page shows it. */
export interface YoutubePlaylist {
  /** Name of the playlist, when YouTube shows it. */
  name?: string;
  /** The videos in order; the page shows about the first 100. */
  videos: YoutubeVideo[];
}

/** What YouTube tells about a video without loading it. */
export interface YoutubeVideoInfo {
  /** Title of the video. */
  title: string;
  /** Channel that uploaded it. */
  channel?: string;
}
