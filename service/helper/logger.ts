import pino from 'pino';
import { config } from './config';
import { Level } from './types/logger.types';

const log = pino({
  level: config.LOG_LEVEL,
  base: null,
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: label => ({ level: label }) },
});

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
  info: (message: string, detail?: unknown) =>
    write(Level.Info, message, detail),
  warn: (message: string, detail?: unknown) =>
    write(Level.Warn, message, detail),
  error: (message: string, detail?: unknown) =>
    write(Level.Error, message, detail),
};
