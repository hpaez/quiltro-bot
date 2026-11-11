import { existsSync } from 'node:fs';
import { z } from 'zod';
import type { Config } from './types/config.types';

if (existsSync('.env')) {
  process.loadEnvFile();
}

const PLACEHOLDER = /^<[A-Z][A-Z0-9_]*>$/;

/** A variable left empty (`KEY=`), or still with its `<PLACEHOLDER>`, counts as not set. */
const emptyToUndefined = (value: unknown): unknown =>
  value === '' || (typeof value === 'string' && PLACEHOLDER.test(value))
    ? undefined
    : value;

const optionalText = z.preprocess(emptyToUndefined, z.string().optional());

export const configSchema = z.object({
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  HENRIKDEV_API_KEY: optionalText,
  GIPHY_API_KEY: optionalText,
  LAVALINK_PASSWORD: optionalText,
  LAVALINK_HOST: z.string().min(1).default('localhost'),
  LAVALINK_PORT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65_535).default(2333),
  ),
  MUSIC_IDLE_MINUTES: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(5),
  ),
  GUILD_MEMBERS_INTENT: z.preprocess(
    emptyToUndefined,
    z
      .enum(['true', 'false', '1', '0'])
      .default('false')
      .transform(value => value === 'true' || value === '1'),
  ),
  TWITCH_CLIENT_ID: optionalText,
  TWITCH_CLIENT_SECRET: optionalText,
  BDO_BOSS_SCHEDULE_FILE: optionalText,
  GEMINI_API_KEY: optionalText,
  GEMINI_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default('gemini-flash-latest'),
  ),
  AI_DAILY_LIMIT: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(20),
  ),
  DATABASE_PATH: z.string().min(1).default('data/jarvis.db'),
  BACKUP_DIR: z.string().min(1).default('data/backups'),
  BACKUP_KEEP: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(7),
  ),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

/**
 * Checks the environment variables and fills in the defaults.
 *
 * @param env - The variables (`process.env`).
 * @returns The settings.
 * @throws {Error} Listing the names and reasons (never the values) when something is wrong.
 */
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = configSchema.safeParse(env);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map(issue => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }

  return parsed.data;
}

export const config = parseConfig(process.env);
