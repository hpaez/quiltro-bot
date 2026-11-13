/** One version of a gif. */
export interface GiphyImage {
  /** URL of the gif file. */
  url?: string;
}

/** The versions of a gif in different sizes. */
export interface GiphyImages {
  /** The gif at its original size. */
  original?: GiphyImage;
}

/** A gif as the Giphy search describes it. */
export interface GiphyGif {
  /** The versions of the gif in different sizes. */
  images?: GiphyImages;
}

/** `GET api.giphy.com/v1/gifs/search` */
export interface GiphySearchResponse {
  /** Gifs that match the search (possibly none). */
  data: GiphyGif[];
}
