import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { orNothing } from '../../../service/helper/optional';

describe('orNothing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('[ERROR] gives nothing when the promise fails', async () => {
    await expect(
      orNothing(Promise.reject(new Error('boom')), 1000),
    ).resolves.toBeUndefined();
  });

  it('[ERROR] gives nothing when it takes longer than the limit', async () => {
    const slow = new Promise<string>(resolve => {
      setTimeout(() => {
        resolve('late');
      }, 5000);
    });

    const result = orNothing(slow, 1000);
    await vi.advanceTimersByTimeAsync(1000);

    await expect(result).resolves.toBeUndefined();
  });

  it('[SUCCESS] gives the result when it arrives in time', async () => {
    await expect(orNothing(Promise.resolve('gif'), 1000)).resolves.toBe('gif');
  });

  it('[SUCCESS] does not leave the timer running', async () => {
    await orNothing(Promise.resolve(1), 1000);

    expect(vi.getTimerCount()).toBe(0);
  });
});
