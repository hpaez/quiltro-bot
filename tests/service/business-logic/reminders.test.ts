import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancelReminder,
  createReminder,
  deliverDueReminders,
  listReminders,
  MAX_REMINDER_TEXT,
  MAX_REMINDERS,
} from '../../../service/business-logic/reminders';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { logger } from '../../../service/helper/logger';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const NOW = 1_000_000;
const MINUTE = 60_000;

const ask = (overrides: Partial<Parameters<typeof createReminder>[0]> = {}) =>
  createReminder({
    userId: 'u1',
    channelId: 'chan-1',
    span: '10m',
    text: 'sacar la basura',
    now: NOW,
    ...overrides,
  });

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('createReminder', () => {
  it.each([
    ['a time that is not one', { span: 'mañana' }, /No entendí/],
    ['less than a minute', { span: '30s' }, /mínimo/],
    ['more than a year', { span: '400d' }, /máximo/],
    ['no text', { text: '   ' }, /qué quieres/],
    [
      'a very long text',
      { text: 'a'.repeat(MAX_REMINDER_TEXT + 1) },
      /muy largo/,
    ],
  ])('[ERROR] refuses %s', (_, overrides, message) => {
    expect(() => ask(overrides)).toThrow(UserError);
    expect(() => ask(overrides)).toThrow(message);
  });

  it('[ERROR] refuses more reminders than the limit', () => {
    for (let index = 0; index < MAX_REMINDERS; index += 1) {
      ask();
    }

    expect(() => ask()).toThrow(/pendientes/);
    expect(() => ask({ userId: 'u2' })).not.toThrow();
  });

  it('[SUCCESS] sets the reminder for the time asked', () => {
    const reminder = ask({ span: '1h30m', text: '  llamar  ' });

    expect(reminder.dueAt).toBe(NOW + 90 * MINUTE);
    expect(listReminders('u1')).toEqual([
      {
        id: reminder.id,
        userId: 'u1',
        channelId: 'chan-1',
        text: 'llamar',
        dueAt: NOW + 90 * MINUTE,
      },
    ]);
  });
});

describe('listReminders and cancelReminder', () => {
  it('[ERROR] cannot cancel a reminder of someone else', () => {
    const { id } = ask();

    expect(() => {
      cancelReminder('u2', id);
    }).toThrow(NotFoundError);
    expect(listReminders('u1')).toHaveLength(1);
  });

  it('[SUCCESS] lists the next reminder first', () => {
    ask({ span: '2h' });
    ask({ span: '5m' });

    expect(listReminders('u1').map(reminder => reminder.dueAt)).toEqual([
      NOW + 5 * MINUTE,
      NOW + 120 * MINUTE,
    ]);
  });

  it('[SUCCESS] cancels a reminder of its owner', () => {
    const { id } = ask();

    cancelReminder('u1', id);

    expect(listReminders('u1')).toEqual([]);
  });
});

describe('deliverDueReminders', () => {
  it('[ERROR] logs the reminder it could not deliver and does not try it again', async () => {
    const { id } = ask();
    const deliver = vi.fn(() => Promise.reject(new Error('DMs closed')));

    await expect(deliverDueReminders(NOW + 10 * MINUTE, deliver)).resolves.toBe(
      1,
    );

    expect(logger.warn).toHaveBeenCalledWith(
      `Could not deliver reminder #${id}`,
      expect.any(Error),
    );
    expect(listReminders('u1')).toEqual([]);
  });

  it('[SUCCESS] delivers only the reminders whose time has come', async () => {
    ask({ span: '10m', text: 'now' });
    ask({ span: '2h', text: 'later' });
    const deliver = vi.fn(() => Promise.resolve());

    await expect(deliverDueReminders(NOW + 11 * MINUTE, deliver)).resolves.toBe(
      1,
    );

    expect(deliver).toHaveBeenCalledOnce();
    expect(deliver).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'now' }),
    );
    expect(listReminders('u1').map(reminder => reminder.text)).toEqual([
      'later',
    ]);
  });

  it('[SUCCESS] does nothing when no reminder is due', async () => {
    const deliver = vi.fn();

    await expect(deliverDueReminders(NOW, deliver)).resolves.toBe(0);
    expect(deliver).not.toHaveBeenCalled();
  });
});
