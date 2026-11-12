import { describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  downloadImage,
  getMapSplashes,
} from '../../../service/integrations/valorant-api';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/**
 * Answers a request the way valorant-api.com does.
 *
 * @param data - The payload.
 * @returns The response, with the payload wrapped in `data`.
 */
const reply = (data: unknown) =>
  Promise.resolve({
    data: { status: 200, data },
    status: 200,
    headers: new Headers(),
  } as never);

describe('getMapSplashes', () => {
  it('[ERROR] turns a failure into an UpstreamError', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));

    await expect(getMapSplashes()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] lists only the maps of competitive that have a screenshot', async () => {
    vi.spyOn(http, 'get').mockImplementation(() =>
      reply([
        { splash: 'a.png', tacticalDescription: 'A/B Sites' },
        { splash: 'b.png', tacticalDescription: null },
        { splash: null, tacticalDescription: 'A/B Sites' },
      ]),
    );

    await expect(getMapSplashes()).resolves.toEqual(['a.png']);
  });
});

describe('downloadImage', () => {
  it('[ERROR] turns a failed download into an UpstreamError', async () => {
    vi.spyOn(http, 'getBuffer').mockRejectedValue(new HttpError(404));

    await expect(
      downloadImage('https://img.test/x.png'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] returns the picture', async () => {
    const picture = Buffer.from('png');
    vi.spyOn(http, 'getBuffer').mockResolvedValue(picture);

    await expect(downloadImage('https://img.test/x.png')).resolves.toBe(
      picture,
    );
  });
});
