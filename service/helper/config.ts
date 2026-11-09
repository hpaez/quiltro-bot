import { existsSync } from 'node:fs';
import { z } from 'zod';

// Docker and CI inject the variables directly, so the .env file is optional.
if (existsSync('.env')) process.loadEnvFile();

/** What `.env.example` has where a secret goes (`<GEMINI_API_KEY>`): a value nobody filled in. */
const PLACEHOLDER = /^<[A-Z][A-Z0-9_]*>$/;

/** A variable left empty (`KEY=`), or still with its `<PLACEHOLDER>`, counts as not set. */
const emptyToUndefined = (value: unknown): unknown =>
  value === '' || (typeof value === 'string' && PLACEHOLDER.test(value))
    ? undefined
    : value;

const optionalText = z.preprocess(emptyToUndefined, z.string().optional());

/** An optional web address, kept as an origin (`https://host`, without a path or a trailing slash). */
const optionalOrigin = z.preprocess(
  emptyToUndefined,
  z
    .url({ protocol: /^https?$/ })
    .transform(value => new URL(value).origin)
    .optional(),
);

const schema = z
  .object({
    DISCORD_TOKEN: z.string().min(1),
    DISCORD_CLIENT_ID: z.string().min(1),
    /** Valorant. Without it the command explains that it is not configured. */
    HENRIKDEV_API_KEY: optionalText,
    /** GIFs of `/ping` and the error messages. Without it they go without GIF. */
    GIPHY_API_KEY: optionalText,
    /** Lavalink password, the audio server of the music commands. Without it they say that music is not configured. */
    LAVALINK_PASSWORD: optionalText,
    /** Where Lavalink listens (`lavalink` in Docker, where it is another container). */
    LAVALINK_HOST: z.string().min(1).default('localhost'),
    LAVALINK_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65_535).default(2333),
    ),
    /** Minutes the bot waits before leaving a voice channel with nobody in it, or with nothing left to play. */
    MUSIC_IDLE_MINUTES: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).default(5),
    ),
    /**
     * Turns on the "Server Members" intent (welcome messages and automatic roles need it).
     * It is privileged: it must also be enabled in the Discord Developer Portal, or the bot
     * cannot log in. That is why it is off unless asked.
     */
    GUILD_MEMBERS_INTENT: z.preprocess(
      emptyToUndefined,
      z
        .enum(['true', 'false', '1', '0'])
        .default('false')
        .transform(value => value === 'true' || value === '1'),
    ),
    /** Keys of a Twitch application (dev.twitch.tv, free). Without them `/notify twitch` explains that it is not configured. */
    TWITCH_CLIENT_ID: optionalText,
    TWITCH_CLIENT_SECRET: optionalText,
    /** JSON file with the schedule of the world bosses of Black Desert. Without it `/bdotimer` explains how to set it up. */
    BDO_BOSS_SCHEDULE_FILE: optionalText,
    /** Key of the Gemini API (Google AI Studio, free tier). Without it `/ask` explains that it is not configured. */
    GEMINI_API_KEY: optionalText,
    /** Model that answers `/ask`. Google renames and retires models, so it is a setting. */
    GEMINI_MODEL: z.preprocess(
      emptyToUndefined,
      z.string().min(1).default('gemini-flash-latest'),
    ),
    /** Questions each person can ask `/ask` per day. */
    AI_DAILY_LIMIT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).default(20),
    ),
    /** Secret of the Discord application (Developer Portal, OAuth2). The login of the web API needs it. */
    DISCORD_CLIENT_SECRET: optionalText,
    /** Public address of the web API, such as `https://api-jarvis.hpaez.dev`. Discord sends people back to it after the login. */
    API_PUBLIC_URL: optionalOrigin,
    /** Address of the website that uses the API (CORS and where the login ends), such as `https://jarvis.hpaez.dev`. */
    WEB_ORIGIN: optionalOrigin,
    /** Where the API listens. Outside Docker it only listens on this machine; the Docker compose files use `0.0.0.0`, reached by the Cloudflare tunnel. */
    API_HOST: z.string().min(1).default('127.0.0.1'),
    API_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(65_535).default(3000),
    ),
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
  })
  // The login needs the three of them, so having only some is a mistake worth stopping the bot for.
  .superRefine((env, context) => {
    const given = [
      env.DISCORD_CLIENT_SECRET,
      env.API_PUBLIC_URL,
      env.WEB_ORIGIN,
    ].filter(Boolean).length;

    if (given > 0 && given < 3) {
      context.addIssue({
        code: 'custom',
        path: ['API_PUBLIC_URL'],
        message:
          'DISCORD_CLIENT_SECRET, API_PUBLIC_URL and WEB_ORIGIN go together: set all three or none',
      });
    }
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
