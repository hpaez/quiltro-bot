/** Data of the ping embeds, ready to show. */

/** What the `/ping` reply shows. */
export interface PingEmbedData {
  /** The joke, with the latency. */
  text: string;
  /** Gif URL that goes with the joke, when there is one. */
  gif?: string;
}

/** A funny answer and what to search on Giphy to go with it. */
export interface PingReply {
  /** The joke. */
  text: string;
  /** What to search on Giphy for a GIF that goes with it. */
  gifTag: string;
}
