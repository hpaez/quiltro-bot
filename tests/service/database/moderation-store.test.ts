import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import { createModerationStore } from '../../../service/database/moderation-store';
import type { ModerationStore } from '../../../service/database/types/moderation-store.types';

describe('moderation store', () => {
  let db: DatabaseSync;
  let store: ModerationStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createModerationStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[SUCCESS] records cases and lists them newest first', () => {
    store.addCase({
      guildId: 'g',
      userId: 'u',
      moderatorId: 'm',
      action: 'warn',
      reason: 'spam',
    });
    const second = store.addCase({
      guildId: 'g',
      userId: 'u',
      moderatorId: 'm',
      action: 'kick',
      reason: undefined,
    });
    store.addCase({
      guildId: 'g',
      userId: 'other',
      moderatorId: 'm',
      action: 'ban',
      reason: 'x',
    });

    expect(store.casesOf('g', 'u').map(entry => entry.action)).toEqual([
      'kick',
      'warn',
    ]);
    expect(store.casesOf('g', 'u')[0]).toMatchObject({
      id: second,
      reason: null,
    });
    expect(store.recentCases('g', 2).map(entry => entry.action)).toEqual([
      'ban',
      'kick',
    ]);
  });

  it('[SUCCESS] counts the uses of the AI command per day and forgets old days', () => {
    store.addAiUse('user-1', '2026-11-08');
    store.addAiUse('user-1', '2026-11-09');

    expect(store.addAiUse('user-1', '2026-11-09')).toBe(2);
    expect(store.aiUsesOf('user-1', '2026-11-08')).toBe(0);
  });
});
