import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerEvent,
  attachEventMessage,
  cancelServerEvent,
  createServerEvent,
  EVENT_REMINDER_MS,
  listUpcomingEvents,
  MAX_EVENT_CAPACITY,
  MAX_EVENT_DESCRIPTION,
  MAX_EVENT_TITLE,
  MAX_UPCOMING_EVENTS,
  requireEvent,
  takeEventReminders,
} from '../../../service/business-logic/server-events';
import type { EventRequest } from '../../../service/business-logic/types/community.types';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

// 2026-06-01 12:00 UTC.
const NOW = Date.UTC(2026, 5, 1, 12, 0, 0);

const request = (overrides: Partial<EventRequest> = {}): EventRequest => ({
  guildId: 'guild-1',
  channelId: 'chan-1',
  creatorId: 'u1',
  title: 'Noche de juegos',
  when: '20-06-2026 21:30',
  description: null,
  capacity: null,
  ...overrides,
});

const create = (overrides: Partial<EventRequest> = {}) =>
  createServerEvent(request(overrides), NOW);

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('createServerEvent', () => {
  it.each([
    ['no title', { title: '  ' }, /título/],
    [
      'a long title',
      { title: 'a'.repeat(MAX_EVENT_TITLE + 1) },
      /título es muy largo/,
    ],
    [
      'a long description',
      { description: 'a'.repeat(MAX_EVENT_DESCRIPTION + 1) },
      /descripción/,
    ],
    ['no room for anybody', { capacity: 0 }, /cupo/],
    ['too much room', { capacity: MAX_EVENT_CAPACITY + 1 }, /cupo/],
    ['a date that is not one', { when: 'mañana' }, /No entendí la fecha/],
    [
      'a date that is not real',
      { when: '31-02-2026 10:00' },
      /No entendí la fecha/,
    ],
    ['a date in the past', { when: '01-01-2026 10:00' }, /ya pasó/],
    ['a date too far away', { when: '01-01-2030 10:00' }, /2 años/],
  ])('[ERROR] refuses %s', (_, overrides, message) => {
    expect(() => create(overrides)).toThrow(UserError);
    expect(() => create(overrides)).toThrow(message);
  });

  it('[ERROR] refuses more events than the limit', () => {
    for (let index = 0; index < MAX_UPCOMING_EVENTS; index += 1) create();

    expect(() => create()).toThrow(/eventos pendientes/);
    expect(() => create({ guildId: 'guild-2' })).not.toThrow();
  });

  it('[SUCCESS] creates the event at the Chilean time asked', () => {
    const { event, yes } = create({
      description: '  Trae snacks  ',
      capacity: 8,
    });

    expect(event).toMatchObject({
      guildId: 'guild-1',
      title: 'Noche de juegos',
      description: 'Trae snacks',
      capacity: 8,
      creatorId: 'u1',
      // Chile is UTC-4 in June.
      startsAt: Date.UTC(2026, 5, 21, 1, 30),
    });
    expect(yes).toEqual([]);
  });

  it('[SUCCESS] remembers the message that shows it', () => {
    const { event } = create();

    attachEventMessage(event.id, 'msg-1');

    expect(requireEvent(event.id).messageId).toBe('msg-1');
  });
});

describe('requireEvent', () => {
  it('[ERROR] says there is no such event', () => {
    expect(() => requireEvent(99)).toThrow(NotFoundError);
  });
});

describe('answerEvent', () => {
  it('[ERROR] refuses answers to an event that does not exist', () => {
    expect(() => answerEvent(99, 'u2', 'yes', NOW)).toThrow(NotFoundError);
  });

  it('[ERROR] refuses answers to a cancelled event', () => {
    const { event } = create();
    cancelServerEvent(event.id, 'u1', false);

    expect(() => answerEvent(event.id, 'u2', 'yes', NOW)).toThrow(/cancelado/);
  });

  it('[ERROR] refuses answers to an event that already started', () => {
    const { event } = create();

    expect(() => answerEvent(event.id, 'u2', 'yes', event.startsAt)).toThrow(
      /ya empezó/,
    );
  });

  it('[ERROR] refuses a yes when the event is full, but accepts a maybe', () => {
    const { event } = create({ capacity: 1 });
    answerEvent(event.id, 'u2', 'yes', NOW);

    expect(() => answerEvent(event.id, 'u3', 'yes', NOW)).toThrow(/lleno/);
    expect(answerEvent(event.id, 'u3', 'maybe', NOW).maybe).toEqual(['u3']);
  });

  it('[SUCCESS] groups the answers, and a person can change theirs', () => {
    const { event } = create();
    answerEvent(event.id, 'u2', 'yes', NOW);
    answerEvent(event.id, 'u3', 'maybe', NOW);
    answerEvent(event.id, 'u4', 'no', NOW);

    const summary = answerEvent(event.id, 'u3', 'yes', NOW);

    expect(summary).toMatchObject({
      yes: ['u2', 'u3'],
      maybe: [],
      no: ['u4'],
    });
  });

  it('[SUCCESS] lets someone who already comes say yes again in a full event', () => {
    const { event } = create({ capacity: 1 });
    answerEvent(event.id, 'u2', 'yes', NOW);

    expect(answerEvent(event.id, 'u2', 'yes', NOW).yes).toEqual(['u2']);
  });
});

describe('cancelServerEvent', () => {
  it('[ERROR] refuses to cancel an event that does not exist', () => {
    expect(() => cancelServerEvent(99, 'u1', true)).toThrow(NotFoundError);
  });

  it('[ERROR] refuses to cancel an event twice', () => {
    const { event } = create();
    cancelServerEvent(event.id, 'u1', false);

    expect(() => cancelServerEvent(event.id, 'u1', false)).toThrow(/ya estaba/);
  });

  it('[ERROR] refuses someone who did not create it and does not manage the server', () => {
    const { event } = create();

    expect(() => cancelServerEvent(event.id, 'u2', false)).toThrow(UserError);
    expect(listUpcomingEvents('guild-1', NOW)).toHaveLength(1);
  });

  it('[SUCCESS] lets who manages the server cancel it', () => {
    const { event } = create();

    expect(cancelServerEvent(event.id, 'u2', true).cancelled).toBe(true);
    expect(listUpcomingEvents('guild-1', NOW)).toEqual([]);
  });
});

describe('takeEventReminders', () => {
  it('[SUCCESS] reminds each event once, with the people who come', () => {
    const { event } = create({ when: '01-06-2026 09:00' });
    answerEvent(event.id, 'u2', 'yes', NOW);
    answerEvent(event.id, 'u3', 'maybe', NOW);

    const soon = event.startsAt - EVENT_REMINDER_MS + 1;
    const [reminder] = takeEventReminders(soon);

    expect(reminder?.event.id).toBe(event.id);
    expect(reminder?.going).toEqual(['u2']);
    expect(takeEventReminders(soon)).toEqual([]);
  });

  it('[SUCCESS] leaves alone the events that are far away', () => {
    create();

    expect(takeEventReminders(NOW)).toEqual([]);
  });
});
