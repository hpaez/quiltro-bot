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

  it('[ERROR] leaves out a screenshot that is not on valorant-api.com', async () => {
    vi.spyOn(http, 'get').mockImplementation(() =>
      reply([
        {
          splash: 'https://attacker.test/a.png',
          tacticalDescription: 'A/B Sites',
        },
        {
          splash: 'http://media.valorant-api.com/maps/b/splash.png',
          tacticalDescription: 'A/B Sites',
        },
      ]),
    );

    await expect(getMapSplashes()).resolves.toEqual([]);
  });

  it('[SUCCESS] lists only the maps of competitive that have a screenshot', async () => {
    const splash = 'https://media.valorant-api.com/maps/a/splash.png';
    vi.spyOn(http, 'get').mockImplementation(() =>
      reply([
        { splash, tacticalDescription: 'A/B Sites' },
        {
          splash: 'https://media.valorant-api.com/maps/b/splash.png',
          tacticalDescription: null,
        },
        { splash: null, tacticalDescription: 'A/B Sites' },
      ]),
    );

    await expect(getMapSplashes()).resolves.toEqual([splash]);
  });
});

describe('downloadImage', () => {
  it('[ERROR] turns a failed download into an UpstreamError', async () => {
    vi.spyOn(http, 'getBuffer').mockRejectedValue(new HttpError(404));

    await expect(
      downloadImage('https://img.test/x.png'),
    ).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[SUCCESS] returns the picture, downloaded only from valorant-api.com', async () => {
    const picture = Buffer.from('png');
    const getBuffer = vi.spyOn(http, 'getBuffer').mockResolvedValue(picture);

    await expect(
      downloadImage('https://media.valorant-api.com/x.png'),
    ).resolves.toBe(picture);
    expect(getBuffer).toHaveBeenCalledWith(
      'https://media.valorant-api.com/x.png',
      { hosts: ['valorant-api.com'] },
    );
  });
});
