import { beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '../../../service/helper/logger';

const log = vi.hoisted(() => ({
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}));

vi.mock('pino', () => ({
  default: Object.assign(() => log, {
    stdTimeFunctions: { isoTime: () => '' },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('logger', () => {
  it('[ERROR] logs an error under `err` so its stack is kept', () => {
    const error = new Error('boom');

    logger.error('It failed', error);

    expect(log.error).toHaveBeenCalledWith({ err: error }, 'It failed');
  });

  it('[SUCCESS] logs a message alone when there is no detail', () => {
    logger.info('Ready');

    expect(log.info).toHaveBeenCalledWith('Ready');
  });

  it('[SUCCESS] logs any other detail under `detail`', () => {
    logger.warn('Odd answer', { status: 418 });

    expect(log.warn).toHaveBeenCalledWith(
      { detail: { status: 418 } },
      'Odd answer',
    );
  });
});
