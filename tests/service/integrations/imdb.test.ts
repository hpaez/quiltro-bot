import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { findTitle } from '../../../service/integrations/imdb';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const serve = (data: unknown): void => {
  vi.spyOn(http, 'get').mockImplementation(() =>
    data instanceof Error
      ? Promise.reject(data)
      : Promise.resolve({ data, status: 200, headers: new Headers() } as never),
  );
};

const suggestion = (overrides: Record<string, unknown> = {}) => ({
  id: 'tt0137523',
  l: 'Fight Club',
  qid: 'movie',
  y: 1999,
  s: 'Brad Pitt, Edward Norton',
  i: { imageUrl: 'https://m.media-amazon.com/x.jpg' },
  ...overrides,
});

beforeEach(() => {
  clearCache();
  vi.restoreAllMocks();
});

describe('findTitle', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(500));

    await expect(findTitle('fight club')).rejects.toBeInstanceOf(UpstreamError);
  });

  it.each([
    ['no list', {}],
    ['text', 'oops'],
  ])('[ERROR] fails when the answer has %s', async (_, body) => {
    serve(body);

    await expect(findTitle('x')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] says nothing matches when the list is empty', async () => {
    serve({ d: [] });

    await expect(findTitle('zzz')).rejects.toBeInstanceOf(NotFoundError);
    await expect(findTitle('zzz')).rejects.toThrow('**zzz**');
  });

  it.each([
    ['not an object', 'x'],
    ['a person', suggestion({ id: 'nm0000093', qid: undefined })],
    ['an id that is not a title', suggestion({ id: 'xx123' })],
    ['a kind that is not a title', suggestion({ qid: 'videoGame' })],
    ['without a name', suggestion({ l: '' })],
    ['without a kind', suggestion({ qid: undefined })],
  ])('[ERROR] skips a suggestion that is %s', async (_, bad) => {
    serve({ d: [bad] });

    await expect(findTitle('x')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('[SUCCESS] gives the first title with year, cast and poster', async () => {
    serve({ d: [suggestion()] });

    await expect(findTitle('  fight club ')).resolves.toEqual({
      id: 'tt0137523',
      name: 'Fight Club',
      year: 1999,
      cast: 'Brad Pitt, Edward Norton',
      poster: 'https://m.media-amazon.com/x.jpg',
    });
    expect(vi.mocked(http.get).mock.calls[0]?.[0]).toContain(
      '/fight%20club.json',
    );
  });

  it.each([
    'movie',
    'tvSeries',
    'tvMiniSeries',
    'tvMovie',
    'tvSpecial',
    'tvShort',
    'short',
  ])('[SUCCESS] accepts the kind %s', async kind => {
    serve({ d: [suggestion({ qid: kind })] });

    await expect(findTitle(kind)).resolves.toMatchObject({ id: 'tt0137523' });
  });

  it('[SUCCESS] skips what is not a title and takes the next one', async () => {
    serve({
      d: [
        suggestion({ id: 'nm1', qid: 'person' }),
        suggestion({ id: 'tt2', l: 'Second' }),
      ],
    });

    await expect(findTitle('x')).resolves.toMatchObject({
      id: 'tt2',
      name: 'Second',
    });
  });

  it('[SUCCESS] leaves out a poster that is not served over https', async () => {
    serve({
      d: [
        suggestion({
          i: { imageUrl: 'http://x/y.jpg' },
          y: undefined,
          s: undefined,
        }),
      ],
    });

    await expect(findTitle('x')).resolves.toMatchObject({
      poster: undefined,
      year: undefined,
      cast: undefined,
    });
  });

  it('[SUCCESS] keeps the answer for a while, whatever the case', async () => {
    serve({ d: [suggestion()] });

    await findTitle('Fight Club');
    await findTitle('fight club');

    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
