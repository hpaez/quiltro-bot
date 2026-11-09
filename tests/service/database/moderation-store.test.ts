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

  it('[ERROR] has nothing for a member or channel that never appeared', () => {
    expect(store.casesOf('guild-1', 'user-1')).toEqual([]);
    expect(store.openTicketOf('guild-1', 'user-1')).toBeUndefined();
    expect(store.ticketByChannel('chan-1')).toBeUndefined();
    expect(store.aiUsesOf('user-1', '2026-11-09')).toBe(0);
  });

  it('[ERROR] cannot close a ticket twice', () => {
    store.createTicket('guild-1', 'chan-1', 'user-1');
    store.closeTicket('chan-1');

    expect(store.closeTicket('chan-1')).toBe(false);
    expect(store.closeTicket('missing')).toBe(false);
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

  it('[SUCCESS] opens a ticket and finds it by member and by channel', () => {
    const id = store.createTicket('guild-1', 'chan-1', 'user-1');

    expect(store.openTicketOf('guild-1', 'user-1')).toMatchObject({
      id,
      channelId: 'chan-1',
      status: 'open',
    });
    expect(store.ticketByChannel('chan-1')?.userId).toBe('user-1');
  });

  it('[SUCCESS] stops counting a ticket as open once it is closed', () => {
    store.createTicket('guild-1', 'chan-1', 'user-1');

    expect(store.closeTicket('chan-1')).toBe(true);
    expect(store.openTicketOf('guild-1', 'user-1')).toBeUndefined();
    expect(store.ticketByChannel('chan-1')?.status).toBe('closed');
  });

  it('[SUCCESS] counts the uses of the AI command per day and forgets old days', () => {
    store.addAiUse('user-1', '2026-11-08');
    store.addAiUse('user-1', '2026-11-09');

    expect(store.addAiUse('user-1', '2026-11-09')).toBe(2);
    expect(store.aiUsesOf('user-1', '2026-11-08')).toBe(0);
  });
});
