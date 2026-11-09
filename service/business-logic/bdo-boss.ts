import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { getGuildConfig } from '../database';
import { config } from '../helper/config';
import { UserError } from '../helper/errors';
import {
  isValidTimeZone,
  zonedParts,
  zonedTimeToUtc,
} from '../helper/timezone';
import type {
  BossAlert,
  BossSchedule,
  BossSettings,
  BossSpawn,
} from './types/feeds.types';

const CHANNEL_KEY = 'bdo.boss_channel';
const ROLE_KEY = 'bdo.boss_role';
const MINUTES_KEY = 'bdo.boss_minutes';
/** Remembers the last spawn that was alerted, so each one is alerted once. */
const LAST_KEY = 'bdo.boss_last';
const MS_PER_MINUTE = 60_000;
/** How many days ahead the next bosses are looked for (a week, plus today). */
const DAYS_AHEAD = 8;
const WEEK = 7;
/** Minutes before the spawn when a server is alerted, if it did not choose. */
export const DEFAULT_BOSS_MINUTES = 15;
/** Range of minutes a server can choose. */
export const BOSS_MINUTES_RANGE = { min: 1, max: 120 } as const;

/** The shape of the file with the schedule of the bosses. */
const scheduleFile = z.object({
  timezone: z.string().refine(isValidTimeZone, 'unknown time zone'),
  spawns: z
    .array(
      z.object({
        days: z.array(z.number().int().min(0).max(6)).optional(),
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        bosses: z.array(z.string().min(1)).min(1),
      }),
    )
    .min(1),
});

/**
 * Reads a schedule of bosses written as JSON.
 *
 * @param json - The content of the file.
 * @returns The schedule.
 * @throws {UserError} When the text is not a valid schedule.
 */
export function parseBossSchedule(json: string): BossSchedule {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new UserError(
      '🗓️ El archivo de horarios de jefes no es un JSON válido.',
    );
  }

  const parsed = scheduleFile.safeParse(raw);
  if (!parsed.success) {
    throw new UserError(
      `🗓️ El archivo de horarios de jefes tiene un error: ${parsed.error.issues[0]?.path.join('.') ?? ''} ${parsed.error.issues[0]?.message ?? ''}`.trim(),
    );
  }

  return {
    timeZone: parsed.data.timezone,
    spawns: parsed.data.spawns.map(spawn => ({
      days: spawn.days,
      time: spawn.time,
      bosses: spawn.bosses,
    })),
  };
}

/**
 * @returns The schedule the owner of the bot set up, or `undefined` when there is none.
 * @throws {UserError} When the file cannot be read or is wrong.
 */
export function getBossSchedule(): BossSchedule | undefined {
  const path = config.BDO_BOSS_SCHEDULE_FILE;
  if (!path) return undefined;

  let json: string;
  try {
    json = readFileSync(path, 'utf8');
  } catch {
    throw new UserError(
      '🗓️ No pude leer el archivo de horarios de jefes (BDO_BOSS_SCHEDULE_FILE).',
    );
  }

  return parseBossSchedule(json);
}

/**
 * Works out when the bosses appear next.
 *
 * @param now - The current moment, in milliseconds.
 * @param schedule - The schedule.
 * @param limit - How many moments to bring.
 * @returns The next moments, the closest first; bosses that appear together share one.
 */
export function nextSpawns(
  now: number,
  schedule: BossSchedule,
  limit: number,
): BossSpawn[] {
  const today = zonedParts(now, schedule.timeZone);
  const byMoment = new Map<number, Set<string>>();

  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const date = new Date(
      Date.UTC(today.year, today.month - 1, today.day + offset),
    );
    const weekday = (today.weekday + offset) % WEEK;

    for (const spawn of schedule.spawns) {
      if (spawn.days && !spawn.days.includes(weekday)) continue;

      const [hour = 0, minute = 0] = spawn.time.split(':').map(Number);
      const at = zonedTimeToUtc(
        {
          year: date.getUTCFullYear(),
          month: date.getUTCMonth() + 1,
          day: date.getUTCDate(),
          hour,
          minute,
        },
        schedule.timeZone,
      );
      if (at <= now) continue;

      const bosses = byMoment.get(at) ?? new Set<string>();
      for (const boss of spawn.bosses) bosses.add(boss);
      byMoment.set(at, bosses);
    }
  }

  return [...byMoment]
    .sort(([a], [b]) => a - b)
    .slice(0, limit)
    .map(([at, bosses]) => ({ at, bosses: [...bosses] }));
}

/**
 * @param guildId - The server.
 * @returns How the server is alerted about the bosses.
 */
export function getBossSettings(guildId: string): BossSettings {
  const saved = getGuildConfig().all(guildId);
  const minutes = Number(saved[MINUTES_KEY]);

  return {
    channelId: saved[CHANNEL_KEY],
    roleId: saved[ROLE_KEY],
    minutes:
      Number.isInteger(minutes) && minutes > 0 ? minutes : DEFAULT_BOSS_MINUTES,
  };
}

/**
 * Turns on the alerts of bosses in a server.
 *
 * @param guildId - The server.
 * @param settings - Where to alert, whom to ping and how many minutes before.
 * @returns The settings after the change.
 * @throws {UserError} When the minutes are out of range.
 */
export function enableBossAlerts(
  guildId: string,
  settings: {
    channelId: string;
    roleId?: string | null;
    minutes?: number | null;
  },
): BossSettings {
  const { minutes } = settings;
  if (
    minutes != null &&
    (!Number.isInteger(minutes) ||
      minutes < BOSS_MINUTES_RANGE.min ||
      minutes > BOSS_MINUTES_RANGE.max)
  ) {
    throw new UserError(
      `⏱️ Los minutos de aviso van de ${BOSS_MINUTES_RANGE.min} a ${BOSS_MINUTES_RANGE.max}.`,
    );
  }

  const store = getGuildConfig();
  store.set(guildId, CHANNEL_KEY, settings.channelId);
  if (settings.roleId === null) store.remove(guildId, ROLE_KEY);
  else if (settings.roleId) store.set(guildId, ROLE_KEY, settings.roleId);
  if (minutes != null) store.set(guildId, MINUTES_KEY, String(minutes));

  return getBossSettings(guildId);
}

/**
 * Turns off the alerts of bosses in a server.
 *
 * @param guildId - The server.
 */
export function disableBossAlerts(guildId: string): void {
  const store = getGuildConfig();
  for (const key of [CHANNEL_KEY, ROLE_KEY, MINUTES_KEY, LAST_KEY]) {
    store.remove(guildId, key);
  }
}

/**
 * Checks whether a server must be alerted now, and remembers it so it is alerted once.
 *
 * @param guildId - The server.
 * @param schedule - The schedule.
 * @param now - The current moment, in milliseconds.
 * @returns The alert, or `undefined` when there is none to send.
 */
export function takeBossAlert(
  guildId: string,
  schedule: BossSchedule,
  now: number,
): BossAlert | undefined {
  const settings = getBossSettings(guildId);
  if (!settings.channelId) return undefined;

  const [spawn] = nextSpawns(now, schedule, 1);
  if (!spawn || spawn.at - now > settings.minutes * MS_PER_MINUTE) {
    return undefined;
  }

  const store = getGuildConfig();
  if (store.get(guildId, LAST_KEY) === String(spawn.at)) return undefined;
  store.set(guildId, LAST_KEY, String(spawn.at));

  return { channelId: settings.channelId, roleId: settings.roleId, spawn };
}
