import type { DatabaseSync } from 'node:sqlite';
import type {
  BinCacheDbRow,
  BinCacheStore,
} from './types/bin-cache-store.types';

/**
 * Builds the access to the BINs already asked to binlist.net.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createBinCacheStore(db: DatabaseSync): BinCacheStore {
  const select = db.prepare(
    'SELECT data, fetched_at FROM bin_cache WHERE bin = ?',
  );
  const upsert = db.prepare(
    `INSERT INTO bin_cache (bin, data, fetched_at) VALUES (?, ?, ?)
     ON CONFLICT (bin) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at`,
  );

  return {
    getBin: bin => {
      const row = select.get(bin) as unknown as BinCacheDbRow | undefined;
      return row ? { data: row.data, fetchedAt: row.fetched_at } : undefined;
    },

    saveBin: (bin, data, fetchedAt) => {
      upsert.run(bin, data, fetchedAt);
    },
  };
}
