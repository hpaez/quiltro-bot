import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { getSteamBanner } from '../../../service/business-logic/steam-banner';
import { getGame } from '../../../service/integrations/steam';

vi.mock('../../../service/integrations/steam');

beforeEach(() => {
  clearCache();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getSteamBanner', () => {
  it('[ERROR] gives nothing when Steam fails', async () => {
    vi.mocked(getGame).mockRejectedValue(new Error('down'));

    await expect(getSteamBanner('1')).resolves.toBeUndefined();
  });

  it('[ERROR] gives nothing when Steam takes more than a few seconds', async () => {
    vi.useFakeTimers();
    vi.mocked(getGame).mockReturnValue(new Promise(() => undefined));

    const banner = getSteamBanner('2');
    await vi.advanceTimersByTimeAsync(3500);

    await expect(banner).resolves.toBeUndefined();
  });

  it('[SUCCESS] gives the banner of the game', async () => {
    vi.mocked(getGame).mockResolvedValue({
      headerImage: 'https://cdn/h.jpg',
    } as never);

    await expect(getSteamBanner('3')).resolves.toBe('https://cdn/h.jpg');
    expect(getGame).toHaveBeenCalledWith('3');
  });

  it('[SUCCESS] gives nothing when the game has no banner', async () => {
    vi.mocked(getGame).mockResolvedValue({ headerImage: undefined } as never);

    await expect(getSteamBanner('4')).resolves.toBeUndefined();
  });

  it('[SUCCESS] keeps the game for a day', async () => {
    vi.mocked(getGame).mockResolvedValue({
      headerImage: 'https://cdn/h.jpg',
    } as never);

    await getSteamBanner('5');
    await getSteamBanner('5');

    expect(getGame).toHaveBeenCalledTimes(1);
  });
});
