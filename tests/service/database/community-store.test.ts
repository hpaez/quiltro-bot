import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createCommunityStore } from '../../../service/database/community-store';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import type {
  CommunityStore,
  NewEvent,
} from '../../../service/database/types/community-store.types';

const newEvent = (overrides: Partial<NewEvent> = {}): NewEvent => ({
  guildId: 'guild-1',
  channelId: 'chan-1',
  title: 'Noche de juegos',
  description: null,
  startsAt: 10_000,
  capacity: null,
  creatorId: 'user-1',
  ...overrides,
});

describe('community store', () => {
  let db: DatabaseSync;
  let store: CommunityStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createCommunityStore(db);
  });

  afterEach(() => {
    db.close();
  });

  describe('levels', () => {
    it('[ERROR] has no level for a member that never spoke, and no place in the ranking', () => {
      expect(store.getLevel('guild-1', 'user-1')).toBeUndefined();
      expect(store.rankOf('guild-1', 'user-1')).toBe(0);
    });

    it('[SUCCESS] adds XP and counts the messages', () => {
      store.addXp('guild-1', 'user-1', 10, 1000);
      const level = store.addXp('guild-1', 'user-1', 5, 2000);

      expect(level).toEqual({
        userId: 'user-1',
        xp: 15,
        messages: 2,
        lastXpAt: 2000,
      });
    });

    it('[SUCCESS] ranks the members by XP', () => {
      store.addXp('guild-1', 'low', 5, 1);
      store.addXp('guild-1', 'high', 50, 1);
      store.addXp('guild-2', 'other', 500, 1);

      expect(store.topLevels('guild-1', 10).map(row => row.userId)).toEqual([
        'high',
        'low',
      ]);
      expect(store.rankOf('guild-1', 'high')).toBe(1);
      expect(store.rankOf('guild-1', 'low')).toBe(2);
    });

    it('[SUCCESS] resets the XP of a server only', () => {
      store.addXp('guild-1', 'user-1', 5, 1);
      store.addXp('guild-2', 'user-1', 5, 1);

      expect(store.resetLevels('guild-1')).toBe(1);
      expect(store.getLevel('guild-2', 'user-1')).toBeDefined();
    });
  });

  describe('reminders', () => {
    it('[ERROR] cannot remove a reminder that is not of that user', () => {
      const id = store.addReminder({
        userId: 'user-1',
        channelId: null,
        text: 'x',
        dueAt: 5,
      });

      expect(store.removeReminder(id, 'user-2')).toBe(false);
      expect(store.removeReminder(999)).toBe(false);
    });

    it('[SUCCESS] finds the reminders whose time has come, oldest first', () => {
      store.addReminder({
        userId: 'u',
        channelId: 'c',
        text: 'late',
        dueAt: 20,
      });
      store.addReminder({
        userId: 'u',
        channelId: null,
        text: 'early',
        dueAt: 10,
      });
      store.addReminder({
        userId: 'u',
        channelId: 'c',
        text: 'future',
        dueAt: 100,
      });

      expect(store.dueReminders(50).map(row => row.text)).toEqual([
        'early',
        'late',
      ]);
      expect(store.remindersOf('u')).toHaveLength(3);
    });

    it('[SUCCESS] removes a reminder, with or without checking its owner', () => {
      const first = store.addReminder({
        userId: 'u',
        channelId: null,
        text: 'a',
        dueAt: 1,
      });
      const second = store.addReminder({
        userId: 'u',
        channelId: null,
        text: 'b',
        dueAt: 2,
      });

      expect(store.removeReminder(first, 'u')).toBe(true);
      expect(store.removeReminder(second)).toBe(true);
      expect(store.remindersOf('u')).toEqual([]);
    });
  });

  describe('events', () => {
    it('[ERROR] has no event that was never created', () => {
      expect(store.getEvent(1)).toBeUndefined();
      expect(store.cancelEvent(1)).toBe(false);
    });

    it('[ERROR] cannot cancel an event twice', () => {
      const id = store.createEvent(newEvent());
      store.cancelEvent(id);

      expect(store.cancelEvent(id)).toBe(false);
    });

    it('[SUCCESS] creates an event and attaches its message', () => {
      const id = store.createEvent(
        newEvent({ description: 'Trae snacks', capacity: 5 }),
      );
      store.setEventMessage(id, 'msg-1');

      expect(store.getEvent(id)).toEqual({
        id,
        guildId: 'guild-1',
        channelId: 'chan-1',
        messageId: 'msg-1',
        title: 'Noche de juegos',
        description: 'Trae snacks',
        startsAt: 10_000,
        capacity: 5,
        creatorId: 'user-1',
        reminded: false,
        cancelled: false,
      });
    });

    it('[SUCCESS] lists the upcoming events of a server, without the cancelled ones', () => {
      store.createEvent(newEvent({ startsAt: 30_000, title: 'Later' }));
      store.createEvent(newEvent({ startsAt: 20_000, title: 'Sooner' }));
      const cancelled = store.createEvent(newEvent({ startsAt: 25_000 }));
      store.createEvent(newEvent({ startsAt: 1, title: 'Past' }));
      store.createEvent(newEvent({ guildId: 'guild-2', startsAt: 25_000 }));
      store.cancelEvent(cancelled);

      expect(
        store.upcomingEvents('guild-1', 5_000).map(row => row.title),
      ).toEqual(['Sooner', 'Later']);
    });

    it('[SUCCESS] finds the events to remind once', () => {
      const id = store.createEvent(newEvent({ startsAt: 1_500 }));
      store.createEvent(newEvent({ startsAt: 99_000 }));

      expect(store.eventsToRemind(1_000, 1_000).map(row => row.id)).toEqual([
        id,
      ]);

      store.markReminded(id);

      expect(store.eventsToRemind(1_000, 1_000)).toEqual([]);
    });

    it('[SUCCESS] keeps the latest answer of each member, in the order they came', () => {
      const id = store.createEvent(newEvent());
      store.setRsvp(id, 'a', 'yes');
      store.setRsvp(id, 'b', 'maybe');
      store.setRsvp(id, 'a', 'no');

      expect(store.rsvps(id)).toEqual([
        { userId: 'a', status: 'no' },
        { userId: 'b', status: 'maybe' },
      ]);
    });
  });
});
