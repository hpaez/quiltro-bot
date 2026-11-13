import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBinCacheStore } from '../../../service/database/bin-cache-store';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import type { BinCacheStore } from '../../../service/database/types/bin-cache-store.types';

describe('BIN cache store', () => {
  let db: DatabaseSync;
  let store: BinCacheStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createBinCacheStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] has nothing for a BIN that was never saved', () => {
    expect(store.getBin('415283')).toBeUndefined();
  });

  it('[SUCCESS] saves a BIN and replaces it when it is saved again', () => {
    store.saveBin('415283', '{"scheme":"visa"}', 1000);
    store.saveBin('415283', '{"scheme":"mastercard"}', 2000);

    expect(store.getBin('415283')).toEqual({
      data: '{"scheme":"mastercard"}',
      fetchedAt: 2000,
    });
  });
});
