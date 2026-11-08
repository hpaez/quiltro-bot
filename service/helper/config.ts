import { existsSync } from 'node:fs';
import { z } from 'zod';

// Docker and CI inject the variables directly, so the .env file is optional.
if (existsSync('.env')) process.loadEnvFile();

/** A variable left empty (`KEY=`) counts as not set. */
const emptyToUndefined = (value: unknown): unknown =>
  value === '' ? undefined : value;

const optionalText = z.preprocess(emptyToUndefined, z.string().optional());

const schema = z.object({
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  /** Valorant. Without it the command explains that it is not configured. */
  HENRIKDEV_API_KEY: optionalText,
  /** GIFs of `/ping` and the error messages. Without it they go without GIF. */
  GIPHY_API_KEY: optionalText,
  /** SQLite file. In Docker it lives in a volume, so it survives the deploys. */
  DATABASE_PATH: z.string().min(1).default('data/jarvis.db'),
  /** Where the copies of the database go (daily, and before migrating). */
  BACKUP_DIR: z.string().min(1).default('data/backups'),
  /** How many daily copies are kept. */
  BACKUP_KEEP: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).default(7),
  ),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

/** The settings of the bot, checked. */
export type Config = z.infer<typeof schema>;

/**
 * Checks the environment variables and fills in the defaults.
 *
 * @param env - The variables (`process.env`).
 * @returns The settings.
 * @throws {Error} Listing the names and reasons (never the values) when something is wrong.
 */
export function parseConfig(env: NodeJS.ProcessEnv): Config {
  const parsed = schema.safeParse(env);

  if (!parsed.success) {
    // The values may be secrets and must never reach the log.
    const problems = parsed.error.issues
      .map(issue => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }

  return parsed.data;
}

export const config = parseConfig(process.env);
