import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  disableBossAlerts,
  enableBossAlerts,
  getBossSchedule,
  getBossSettings,
  nextSpawns,
  parseBossSchedule,
  takeBossAlert,
} from '../../../service/business-logic/bdo-boss';
import type { BossSchedule } from '../../../service/business-logic/types/feeds.types';
import { config } from '../../../service/helper/config';
import { UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const GUILD = 'guild-1';
const MINUTE = 60_000;
/** Monday 9 November 2026, 13:00 UTC. */
const NOW = Date.UTC(2026, 10, 9, 13, 0);

let stores: ReturnType<typeof useMemoryStores>;
const original = config.BDO_BOSS_SCHEDULE_FILE;

beforeEach(() => {
  stores = useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
  config.BDO_BOSS_SCHEDULE_FILE = original;
});

const utc: BossSchedule = {
  timeZone: 'UTC',
  spawns: [
    { days: undefined, time: '12:00', bosses: ['Daily'] },
    { days: [0, 6], time: '20:00', bosses: ['Weekend', 'Daily'] },
    { days: undefined, time: '20:00', bosses: ['Daily'] },
  ],
};

const noDays: BossSchedule = {
  timeZone: 'UTC',
  spawns: [{ days: [], time: '10:00', bosses: ['A'] }],
};

describe('parseBossSchedule', () => {
  it('[ERROR] refuses text that is not JSON', () => {
    expect(() => parseBossSchedule('{nope')).toThrow('JSON');
  });

  it.each([
    [
      'an unknown time zone',
      { timezone: 'Mars/Olympus', spawns: [{ time: '10:00', bosses: ['A'] }] },
    ],
    [
      'a bad time',
      { timezone: 'UTC', spawns: [{ time: '25:00', bosses: ['A'] }] },
    ],
    [
      'a bad day',
      {
        timezone: 'UTC',
        spawns: [{ days: [7], time: '10:00', bosses: ['A'] }],
      },
    ],
    ['no bosses', { timezone: 'UTC', spawns: [{ time: '10:00', bosses: [] }] }],
    ['no spawns', { timezone: 'UTC', spawns: [] }],
    ['no zone', { spawns: [{ time: '10:00', bosses: ['A'] }] }],
  ])('[ERROR] refuses %s', (_, content) => {
    expect(() => parseBossSchedule(JSON.stringify(content))).toThrow(UserError);
  });

  it('[ERROR] refuses what is not an object', () => {
    expect(() => parseBossSchedule('5')).toThrow('error');
  });

  it('[SUCCESS] reads a schedule', () => {
    expect(
      parseBossSchedule(
        JSON.stringify({
          timezone: 'America/Santiago',
          spawns: [
            { days: [1], time: '09:30', bosses: ['A'] },
            { time: '10:00', bosses: ['B'] },
          ],
        }),
      ),
    ).toEqual({
      timeZone: 'America/Santiago',
      spawns: [
        { days: [1], time: '09:30', bosses: ['A'] },
        { days: undefined, time: '10:00', bosses: ['B'] },
      ],
    });
  });
});

describe('getBossSchedule', () => {
  const fileWith = (content: string): string => {
    const path = join(mkdtempSync(join(tmpdir(), 'bdo-')), 'schedule.json');
    writeFileSync(path, content);
    return path;
  };

  it('[ERROR] says the file cannot be read', () => {
    config.BDO_BOSS_SCHEDULE_FILE = join(tmpdir(), 'does-not-exist-bdo.json');

    expect(() => getBossSchedule()).toThrow('No pude leer');
  });

  it('[ERROR] says the file is wrong', () => {
    config.BDO_BOSS_SCHEDULE_FILE = fileWith('{}');

    expect(() => getBossSchedule()).toThrow(UserError);
  });

  it('[SUCCESS] gives nothing when no file was set up', () => {
    config.BDO_BOSS_SCHEDULE_FILE = undefined;

    expect(getBossSchedule()).toBeUndefined();
  });

  it('[SUCCESS] reads the file that was set up', () => {
    config.BDO_BOSS_SCHEDULE_FILE = fileWith(
      JSON.stringify({
        timezone: 'UTC',
        spawns: [{ time: '10:00', bosses: ['A'] }],
      }),
    );

    expect(getBossSchedule()).toMatchObject({ timeZone: 'UTC' });
  });
});

describe('nextSpawns', () => {
  it('[SUCCESS] lists the next moments, the closest first, merging bosses that appear together', () => {
    expect(nextSpawns(NOW, utc, 4)).toEqual([
      { at: Date.UTC(2026, 10, 9, 20, 0), bosses: ['Daily'] },
      { at: Date.UTC(2026, 10, 10, 12, 0), bosses: ['Daily'] },
      { at: Date.UTC(2026, 10, 10, 20, 0), bosses: ['Daily'] },
      { at: Date.UTC(2026, 10, 11, 12, 0), bosses: ['Daily'] },
    ]);
  });

  it('[SUCCESS] adds the bosses of a day only on that day', () => {
    const saturday = Date.UTC(2026, 10, 14, 13, 0);

    expect(nextSpawns(saturday, utc, 1)).toEqual([
      { at: Date.UTC(2026, 10, 14, 20, 0), bosses: ['Weekend', 'Daily'] },
    ]);
  });

  it('[SUCCESS] does not list a moment that already came', () => {
    const exactly = Date.UTC(2026, 10, 9, 20, 0);

    expect(nextSpawns(exactly, utc, 1)[0]?.at).toBe(
      Date.UTC(2026, 10, 10, 12, 0),
    );
  });

  it('[SUCCESS] counts the days in the time zone of the schedule', () => {
    const chile: BossSchedule = {
      timeZone: 'America/Santiago',
      spawns: [{ days: [1], time: '12:00', bosses: ['Monday'] }],
    };

    // 13:00 UTC is 10:00 in Chile (UTC-3 in November): noon on Monday is still ahead.
    expect(nextSpawns(NOW, chile, 1)).toEqual([
      { at: Date.UTC(2026, 10, 9, 15, 0), bosses: ['Monday'] },
    ]);
  });

  it('[SUCCESS] gives nothing when no day matches', () => {
    expect(nextSpawns(NOW, noDays, 3)).toEqual([]);
  });
});

describe('boss alert settings', () => {
  const nothing = { channelId: undefined, roleId: undefined, minutes: 15 };

  it.each([0, 121, 2.5])('[ERROR] refuses %s minutes', minutes => {
    expect(() =>
      enableBossAlerts(GUILD, { channelId: 'chan-1', minutes }),
    ).toThrow(UserError);
    expect(getBossSettings(GUILD).channelId).toBeUndefined();
  });

  it('[SUCCESS] starts with nothing set and 15 minutes', () => {
    expect(getBossSettings(GUILD)).toEqual(nothing);
  });

  it('[SUCCESS] saves the channel, the role and the minutes, and can change them', () => {
    expect(
      enableBossAlerts(GUILD, {
        channelId: 'chan-1',
        roleId: 'role-1',
        minutes: 30,
      }),
    ).toEqual({ channelId: 'chan-1', roleId: 'role-1', minutes: 30 });

    expect(
      enableBossAlerts(GUILD, {
        channelId: 'chan-2',
        roleId: null,
        minutes: null,
      }),
    ).toEqual({ channelId: 'chan-2', roleId: undefined, minutes: 30 });
  });

  it('[SUCCESS] goes back to 15 minutes when the saved value is not valid', () => {
    stores.guildConfig.set(GUILD, 'bdo.boss_minutes', 'abc');

    expect(getBossSettings(GUILD).minutes).toBe(15);
  });

  it('[SUCCESS] turns everything off', () => {
    enableBossAlerts(GUILD, {
      channelId: 'chan-1',
      roleId: 'role-1',
      minutes: 30,
    });

    disableBossAlerts(GUILD);

    expect(getBossSettings(GUILD)).toEqual(nothing);
  });
});

describe('takeBossAlert', () => {
  const at = Date.UTC(2026, 10, 9, 20, 0);

  it('[SUCCESS] does not alert a server that did not subscribe', () => {
    expect(takeBossAlert(GUILD, utc, at - 5 * MINUTE)).toBeUndefined();
  });

  it('[SUCCESS] does not alert before the window', () => {
    enableBossAlerts(GUILD, { channelId: 'chan-1', minutes: 15 });

    // The next boss is 7 hours away.
    expect(takeBossAlert(GUILD, utc, NOW)).toBeUndefined();
  });

  it('[SUCCESS] alerts once when the boss is within the window', () => {
    enableBossAlerts(GUILD, {
      channelId: 'chan-1',
      roleId: 'role-1',
      minutes: 15,
    });

    const first = takeBossAlert(GUILD, utc, at - 10 * MINUTE);
    const again = takeBossAlert(GUILD, utc, at - 9 * MINUTE);

    expect(first).toEqual({
      channelId: 'chan-1',
      roleId: 'role-1',
      spawn: { at, bosses: ['Daily'] },
    });
    expect(again).toBeUndefined();
  });

  it('[SUCCESS] alerts again for the next boss', () => {
    enableBossAlerts(GUILD, { channelId: 'chan-1', minutes: 15 });
    const next = Date.UTC(2026, 10, 10, 12, 0);

    takeBossAlert(GUILD, utc, at - 10 * MINUTE);

    expect(takeBossAlert(GUILD, utc, next - 5 * MINUTE)).toMatchObject({
      spawn: { at: next },
    });
  });

  it('[SUCCESS] has nothing to say when the schedule has no bosses ahead', () => {
    enableBossAlerts(GUILD, { channelId: 'chan-1' });

    expect(takeBossAlert(GUILD, noDays, NOW)).toBeUndefined();
  });
});
