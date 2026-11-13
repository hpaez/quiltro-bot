import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  errorGifTags,
  getErrorGif,
  getOptionalGif,
} from '../../../service/business-logic/gif';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { getGif } from '../../../service/integrations/giphy';

vi.mock('../../../service/integrations/giphy');

afterEach(() => {
  vi.useRealTimers();
});

describe('getOptionalGif', () => {
  it('[ERROR] gives nothing when Giphy fails', async () => {
    vi.mocked(getGif).mockRejectedValue(new Error('down'));

    await expect(getOptionalGif('cats')).resolves.toBeUndefined();
  });

  it('[ERROR] gives nothing when Giphy takes more than a few seconds', async () => {
    vi.useFakeTimers();
    vi.mocked(getGif).mockReturnValue(new Promise(() => undefined));

    const gif = getOptionalGif('cats');
    await vi.advanceTimersByTimeAsync(3500);

    await expect(gif).resolves.toBeUndefined();
  });

  it('[SUCCESS] gives the gif of the search', async () => {
    vi.mocked(getGif).mockResolvedValue('https://g/cat.gif');

    await expect(getOptionalGif('cats')).resolves.toBe('https://g/cat.gif');
    expect(getGif).toHaveBeenCalledWith('cats');
  });
});

describe('errorGifTags', () => {
  it.each([
    [
      new NotFoundError('x'),
      'valorant',
      ['valorant confused', 'confused searching'],
    ],
    [
      new UpstreamError('x'),
      'justwatch',
      ['movie popcorn broken', 'this is fine fire'],
    ],
    [new UserError('x'), 'music', ['dj music fail', 'oops facepalm']],
    [
      new Error('x'),
      'tracking',
      ['package delivery error', 'computer explosion'],
    ],
  ])(
    '[SUCCESS] uses the topic of the command and the kind of failure (%s, %s)',
    (error, command, tags) => {
      expect(errorGifTags(error, command)).toEqual(tags);
    },
  );

  it('[SUCCESS] puts the search the error chose first', () => {
    expect(
      errorGifTags(new NotFoundError('x', 'shaking head'), 'justwatch'),
    ).toEqual(['shaking head', 'movie popcorn confused', 'confused searching']);
  });

  it('[SUCCESS] uses only the kind of failure for a command without a topic', () => {
    expect(errorGifTags(new UserError('x'), 'unknown')).toEqual([
      'oops facepalm',
    ]);
  });
});

describe('getErrorGif', () => {
  it('[ERROR] gives nothing when no search finds a gif', async () => {
    vi.mocked(getGif).mockResolvedValue(undefined);

    await expect(
      getErrorGif(new UserError('x'), 'music'),
    ).resolves.toBeUndefined();
    expect(getGif).toHaveBeenCalledWith('oops facepalm');
  });

  it('[SUCCESS] falls back to the next search when one finds nothing', async () => {
    vi.mocked(getGif).mockImplementation(tag =>
      Promise.resolve(
        tag === 'confused searching' ? 'https://g/c.gif' : undefined,
      ),
    );

    await expect(getErrorGif(new NotFoundError('x'), 'valorant')).resolves.toBe(
      'https://g/c.gif',
    );
    expect(getGif).toHaveBeenCalledWith('valorant confused');
  });
});
