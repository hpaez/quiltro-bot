import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { logger } from '../../../service/helper/logger';
import {
  startJob,
  stopAllJobs,
  stopJob,
} from '../../../service/helper/scheduler';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  stopAllJobs();
  vi.useRealTimers();
});

describe('startJob', () => {
  it('[ERROR] logs a run that fails and keeps going', async () => {
    const run = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(undefined);
    startJob({ name: 'fragile', everyMs: 1000, run });

    await vi.advanceTimersByTimeAsync(2000);

    expect(logger.error).toHaveBeenCalledWith(
      'Job "fragile" failed',
      expect.any(Error),
    );
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('[ERROR] does not start a run on top of one that is still going', async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        }),
    );
    startJob({ name: 'slow', everyMs: 1000, run });

    await vi.advanceTimersByTimeAsync(3000);
    expect(run).toHaveBeenCalledTimes(1);

    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] runs the job every time its turn comes', async () => {
    const run = vi.fn();
    startJob({ name: 'tick', everyMs: 1000, run });

    await vi.advanceTimersByTimeAsync(3000);

    expect(run).toHaveBeenCalledTimes(3);
  });

  it('[SUCCESS] replaces a job that has the same name', async () => {
    const first = vi.fn();
    const second = vi.fn();
    startJob({ name: 'same', everyMs: 1000, run: first });
    startJob({ name: 'same', everyMs: 1000, run: second });

    await vi.advanceTimersByTimeAsync(1000);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });
});

describe('stopJob', () => {
  it('[SUCCESS] ignores a job that does not exist', () => {
    expect(() => {
      stopJob('ghost');
    }).not.toThrow();
  });

  it('[SUCCESS] stops one job and stopAllJobs stops the rest', async () => {
    const one = vi.fn();
    const two = vi.fn();
    startJob({ name: 'one', everyMs: 1000, run: one });
    startJob({ name: 'two', everyMs: 1000, run: two });

    stopJob('one');
    await vi.advanceTimersByTimeAsync(1000);
    expect(one).not.toHaveBeenCalled();
    expect(two).toHaveBeenCalledOnce();

    stopAllJobs();
    await vi.advanceTimersByTimeAsync(5000);
    expect(two).toHaveBeenCalledOnce();
  });
});
