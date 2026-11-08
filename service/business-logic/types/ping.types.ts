/** Data of the ping embeds, ready to show. */

/** What the `/ping` reply shows. */
export interface PingEmbedData {
  /** The joke, with the latency. */
  text: string;
  /** Gif URL that goes with the joke, when there is one. */
  gif?: string;
}
