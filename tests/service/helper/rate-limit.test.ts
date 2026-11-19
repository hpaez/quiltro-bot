import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../../../service/helper/rate-limit';

const WINDOW_MS = 30_000;

describe('createRateLimiter', () => {
  it('[ERROR] refuses a use over the limit and says how long to wait', () => {
    const limiter = createRateLimiter({
      limit: 2,
      windowMs: WINDOW_MS,
      maxKeys: 10,
    });

    expect(limiter.take('user:cmd', 1000)).toBe(0);
    expect(limiter.take('user:cmd', 5000)).toBe(0);

    expect(limiter.take('user:cmd', 6000)).toBe(1000 + WINDOW_MS - 6000);
  });

  it('[ERROR] does not count a refused use', () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: WINDOW_MS,
      maxKeys: 10,
    });

    limiter.take('user:cmd', 0);
    limiter.take('user:cmd', 10_000);

    expect(limiter.take('user:cmd', WINDOW_MS + 1)).toBe(0);
  });

  it('[SUCCESS] allows the use again once the oldest one leaves the window', () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: WINDOW_MS,
      maxKeys: 10,
    });

    limiter.take('user:cmd', 0);

    expect(limiter.take('user:cmd', WINDOW_MS)).toBe(0);
  });

  it('[SUCCESS] counts each key apart', () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: WINDOW_MS,
      maxKeys: 10,
    });

    limiter.take('ana:cmd', 0);

    expect(limiter.take('bob:cmd', 0)).toBe(0);
    expect(limiter.take('ana:other', 0)).toBe(0);
  });

  it('[SUCCESS] forgets the oldest used key when it remembers too many', () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: WINDOW_MS,
      maxKeys: 2,
    });

    limiter.take('first', 0);
    limiter.take('second', 1);
    limiter.take('third', 2);

    expect(limiter.take('first', 3)).toBe(0);
    expect(limiter.take('third', 4)).toBeGreaterThan(0);
  });

  it('[SUCCESS] forgets the keys without recent uses before the active ones', () => {
    const limiter = createRateLimiter({
      limit: 1,
      windowMs: WINDOW_MS,
      maxKeys: 2,
    });

    limiter.take('idle', 0);
    limiter.take('active', WINDOW_MS + 1);
    limiter.take('new', WINDOW_MS + 2);

    expect(limiter.take('active', WINDOW_MS + 3)).toBeGreaterThan(0);
  });
});
