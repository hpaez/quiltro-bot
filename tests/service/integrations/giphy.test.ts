import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import { getGif } from '../../../service/integrations/giphy';

const settings = vi.hoisted(() => ({ GIPHY_API_KEY: 'giphy-key' }));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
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

const gif = (url: string) => ({ images: { original: { url } } });

beforeEach(() => {
  settings.GIPHY_API_KEY = 'giphy-key';
  vi.restoreAllMocks();
});

describe('getGif', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    serve(new HttpError(429));

    await expect(getGif('cats')).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] gives nothing, without asking, when there is no key', async () => {
    settings.GIPHY_API_KEY = '';
    vi.spyOn(http, 'get');

    await expect(getGif('cats')).resolves.toBeUndefined();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('[SUCCESS] gives nothing when Giphy finds nothing', async () => {
    serve({ data: [] });

    await expect(getGif('zzz')).resolves.toBeUndefined();
  });

  it('[SUCCESS] skips the gifs with no original image', async () => {
    serve({ data: [{ images: {} }, {}, gif('https://g/ok.gif')] });

    await expect(getGif('cats')).resolves.toBe('https://g/ok.gif');
  });

  it('[SUCCESS] picks one of the results at random', async () => {
    serve({
      data: [
        gif('https://g/1.gif'),
        gif('https://g/2.gif'),
        gif('https://g/3.gif'),
      ],
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    await expect(getGif('cats')).resolves.toBe('https://g/3.gif');
  });

  it('[SUCCESS] asks with the key, the text and a family friendly rating', async () => {
    serve({ data: [] });

    await getGif('earthquake');

    expect(vi.mocked(http.get).mock.calls[0]?.[1]?.params).toMatchObject({
      api_key: 'giphy-key',
      q: 'earthquake',
      rating: 'pg-13',
    });
  });
});
