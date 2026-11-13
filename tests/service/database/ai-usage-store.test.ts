import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAiUsageStore } from '../../../service/database/ai-usage-store';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import type { AiUsageStore } from '../../../service/database/types/ai-usage-store.types';

describe('AI usage store', () => {
  let db: DatabaseSync;
  let store: AiUsageStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createAiUsageStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[SUCCESS] counts the uses of the AI command per day and forgets old days', () => {
    store.addAiUse('user-1', '2026-11-08');
    store.addAiUse('user-1', '2026-11-09');

    expect(store.addAiUse('user-1', '2026-11-09')).toBe(2);
    expect(store.aiUsesOf('user-1', '2026-11-08')).toBe(0);
  });
});
