import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getTeletonGoal,
  getTeletonTotal,
} from '../../../service/integrations/teleton';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown, headers: Record<string, string> = {}): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({
          data,
          status: 200,
          headers: new Headers(headers),
        } as never),
  );
};

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('getTeletonTotal', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(getTeletonTotal()).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['no figure', {}],
    ['a figure that is not an amount', { cifra: 'mucho' }],
    ['dots in the wrong place', { cifra: '21.4930.10' }],
    ['a figure that is too big', { cifra: 1e30 }],
    ['text', 'oops'],
  ])('[ERROR] fails with %s', async (_, body) => {
    serve(body);

    await expect(getTeletonTotal()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads an amount written with dots and the time of the file', async () => {
    serve(
      { cifra: '21.493.010.747' },
      { 'last-modified': 'Sun, 08 Nov 2026 15:00:00 GMT' },
    );

    await expect(getTeletonTotal()).resolves.toEqual({
      amount: 21493010747,
      updatedAt: Date.parse('2026-11-08T15:00:00Z'),
    });
  });

  it('[SUCCESS] accepts an amount that comes as a number', async () => {
    serve({ cifra: 5000 });

    await expect(getTeletonTotal()).resolves.toEqual({
      amount: 5000,
      updatedAt: undefined,
    });
  });

  it('[SUCCESS] has no time when the server says nonsense', async () => {
    serve({ cifra: 1 }, { 'last-modified': 'yesterday' });

    expect((await getTeletonTotal()).updatedAt).toBeUndefined();
  });

  it('[SUCCESS] keeps the answer for a minute', async () => {
    serve({ cifra: 1 });

    await getTeletonTotal();
    await getTeletonTotal();

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});

describe('getTeletonGoal', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(404));

    await expect(getTeletonGoal()).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['a script without the goal block', 'var x = 1;'],
    ['something that is not text', { meta: 1 }],
    ['an announced goal without amount', 'meta: { anunciada: true }'],
    ['an announced goal of zero', 'meta: { monto: 0, anunciada: true }'],
  ])('[ERROR] fails with %s', async (_, body) => {
    serve(body);

    await expect(getTeletonGoal()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] reads the amount of an announced goal', async () => {
    serve('x; meta: { monto: 44253268546, anunciada: true }; y');

    await expect(getTeletonGoal()).resolves.toBe(44253268546);
  });

  it('[SUCCESS] has no goal when it was not announced yet', async () => {
    serve('meta: { monto: 100, anunciada: false }');

    await expect(getTeletonGoal()).resolves.toBeUndefined();
  });
});
