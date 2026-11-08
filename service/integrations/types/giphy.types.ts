/*
 * Giphy payload. Only the fields Jarvis reads are typed, with the names the
 * API uses.
 */

/** A gif as the Giphy search describes it. */
export interface GiphyGif {
  images?: {
    original?: {
      /** URL of the gif file. */
      url?: string;
    };
  };
}

/** `GET api.giphy.com/v1/gifs/search` */
export interface GiphySearchResponse {
  /** Gifs that match the search (possibly none). */
  data: GiphyGif[];
}
