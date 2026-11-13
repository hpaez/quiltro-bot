/** A BIN remembered in the database. */
export interface CachedBin {
  /** What the bot knows about the BIN, as JSON. */
  data: string;
  /** When it was asked, in milliseconds since 1970. */
  fetchedAt: number;
}

/** The BINs already asked to binlist.net, which allows very few requests. */
export interface BinCacheStore {
  /** @returns What was saved for the BIN, if anything. */
  getBin(bin: string): CachedBin | undefined;
  /** Saves (or replaces) what is known about a BIN. */
  saveBin(bin: string, data: string, fetchedAt: number): void;
}

/** A row of `bin_cache`, as SQLite returns it. */
export interface BinCacheDbRow {
  /** What the bot knows about the BIN, as JSON. */
  data: string;
  /** When it was asked, in milliseconds since 1970. */
  fetched_at: number;
}
