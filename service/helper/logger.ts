import pino from 'pino';
import { config } from './config';

// JSON lines to stdout (what `docker logs` shows). `npm run dev` pipes them
// through pino-pretty to read them comfortably. No transport on purpose: they
// run in worker threads, which do not work once the bot is bundled.
const log = pino({
  level: config.LOG_LEVEL,
  base: null,
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: label => ({ level: label }) },
});

type Level = 'info' | 'warn' | 'error';

/**
 * Writes `message`, with `detail` (an error or any value) as structured data.
 * Errors go under `err`, so pino prints their message and stack.
 */
function write(level: Level, message: string, detail?: unknown): void {
  if (detail === undefined) {
    log[level](message);
    return;
  }
  log[level](detail instanceof Error ? { err: detail } : { detail }, message);
}

export const logger = {
  info: (message: string, detail?: unknown) => write('info', message, detail),
  warn: (message: string, detail?: unknown) => write('warn', message, detail),
  error: (message: string, detail?: unknown) => write('error', message, detail),
};
