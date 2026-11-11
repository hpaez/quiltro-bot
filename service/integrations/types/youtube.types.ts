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

/** A video of a YouTube channel. */
export interface YoutubeFeedVideo {
  /** Id of the video. */
  id: string;
  /** Title of the video. */
  title: string;
  /** Link to watch it. */
  url: string;
  /** When it was published, in milliseconds since the epoch. */
  publishedAt: number;
}

/** The latest videos of a YouTube channel. */
export interface YoutubeFeed {
  /** Id of the channel (`UC` and 22 characters). */
  channelId: string;
  /** Name of the channel. */
  channelTitle: string;
  /** The newest first. */
  videos: YoutubeFeedVideo[];
}
