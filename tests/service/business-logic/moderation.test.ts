import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actionProblem,
  cleanReason,
  getLogChannel,
  HISTORY_SHOWN,
  historyOf,
  MAX_REASON,
  parseTimeoutSpan,
  recordCase,
  setLogChannel,
} from '../../../service/business-logic/moderation';
import type { ActionPeople } from '../../../service/business-logic/types/moderation.types';
import { UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const GUILD = 'guild-1';

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

const people = (overrides: Partial<ActionPeople> = {}): ActionPeople => ({
  actorId: 'mod',
  targetId: 'member',
  botId: 'bot',
  ownerId: 'owner',
  actorPosition: 5,
  targetPosition: 2,
  botPosition: 8,
  ...overrides,
});

describe('actionProblem', () => {
  it.each([
    ['yourself', { targetId: 'mod' }, 'ti mismo'],
    ['the bot', { targetId: 'bot' }, 'mí misma'],
    ['the owner', { targetId: 'owner' }, 'dueño'],
    ['somebody as high as you', { targetPosition: 5 }, 'tuyo'],
    ['somebody higher than you', { targetPosition: 6 }, 'tuyo'],
    [
      'somebody as high as the bot',
      { targetPosition: 8, actorPosition: 9 },
      'mío',
    ],
  ])('[ERROR] refuses to sanction %s', (_, overrides, text) => {
    expect(actionProblem(people(overrides))).toContain(text);
  });

  it('[SUCCESS] allows a member with a lower role', () => {
    expect(actionProblem(people())).toBeUndefined();
  });

  it('[SUCCESS] allows somebody who is not in the server', () => {
    expect(
      actionProblem(people({ targetPosition: undefined })),
    ).toBeUndefined();
  });

  it('[SUCCESS] lets the owner sanction anyone below the bot', () => {
    expect(
      actionProblem(
        people({ actorId: 'owner', actorPosition: 0, targetPosition: 7 }),
      ),
    ).toBeUndefined();
  });
});

describe('parseTimeoutSpan', () => {
  it.each(['soon', '', '30s', '29d'])('[ERROR] refuses «%s»', text => {
    expect(() => parseTimeoutSpan(text)).toThrow(UserError);
  });

  it('[SUCCESS] reads the time in milliseconds', () => {
    expect(parseTimeoutSpan('1m')).toBe(60_000);
    expect(parseTimeoutSpan('1d12h')).toBe(36 * 3_600_000);
    expect(parseTimeoutSpan('28d')).toBe(28 * 86_400_000);
  });
});

describe('cleanReason', () => {
  it('[ERROR] refuses a reason that is too long', () => {
    expect(() => cleanReason('x'.repeat(MAX_REASON + 1))).toThrow(UserError);
  });

  it('[SUCCESS] trims the reason and treats a blank one as none', () => {
    expect(cleanReason('  spam  ')).toBe('spam');
    expect(cleanReason('   ')).toBeUndefined();
    expect(cleanReason(null)).toBeUndefined();
    expect(cleanReason(undefined)).toBeUndefined();
  });
});

describe('recordCase and historyOf', () => {
  const add = (action: string, userId = 'member') =>
    recordCase({
      guildId: GUILD,
      userId,
      moderatorId: 'mod',
      action,
      reason: undefined,
    });

  it('[SUCCESS] saves the case with its number', () => {
    const first = add('warn');
    const second = add('ban');

    expect(first).toMatchObject({ action: 'warn', reason: null });
    expect(first.id).toBeGreaterThan(0);
    expect(second.id).toBeGreaterThan(first.id);
  });

  it('[SUCCESS] gives the history of a member, newest first, counting the warnings', () => {
    add('warn');
    add('timeout');
    add('warn');
    add('warn', 'other');

    const { cases, total, warnings } = historyOf(GUILD, 'member');

    expect(total).toBe(3);
    expect(warnings).toBe(2);
    expect(cases.map(entry => entry.action)).toEqual([
      'warn',
      'timeout',
      'warn',
    ]);
  });

  it('[SUCCESS] shows only the last cases of a long history', () => {
    for (let i = 0; i < HISTORY_SHOWN + 3; i++) {
      add('warn');
    }

    const { cases, total } = historyOf(GUILD, 'member');

    expect(cases).toHaveLength(HISTORY_SHOWN);
    expect(total).toBe(HISTORY_SHOWN + 3);
  });

  it('[SUCCESS] has an empty history for a member with no cases', () => {
    expect(historyOf(GUILD, 'nobody')).toEqual({
      cases: [],
      total: 0,
      warnings: 0,
    });
  });
});

describe('the log channel', () => {
  it('[SUCCESS] is chosen and cleared', () => {
    expect(getLogChannel(GUILD)).toBeUndefined();

    setLogChannel(GUILD, 'chan-1');
    expect(getLogChannel(GUILD)).toBe('chan-1');

    setLogChannel(GUILD, null);
    expect(getLogChannel(GUILD)).toBeUndefined();
  });
});
