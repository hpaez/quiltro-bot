import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEALS_SHOWN,
  getDealPage,
  getFreeGamePages,
  MAX_DEAL_PRICE,
} from '../../../service/business-logic/offers';
import { clearCache } from '../../../service/helper/cache';
import { UserError } from '../../../service/helper/errors';
import { getSteamDeals } from '../../../service/integrations/cheapshark';
import { getEpicFreeGames } from '../../../service/integrations/epicgames';
import { getGame } from '../../../service/integrations/steam';
import type { SteamDeal } from '../../../service/integrations/types/cheapshark.types';
import type { SteamGame } from '../../../service/integrations/types/steam.types';

vi.mock('../../../service/integrations/cheapshark');
vi.mock('../../../service/integrations/epicgames');
vi.mock('../../../service/integrations/steam');

/**
 * A deal of Steam.
 *
 * @param steamAppId - Its app id, if CheapShark knows it.
 * @returns The deal.
 */
const deal = (steamAppId: string | undefined): SteamDeal => ({
  title: `Game ${steamAppId}`,
  salePrice: 5,
  normalPrice: 10,
  savings: 50,
  steamAppId,
  url: 'https://store.test',
  thumbnailUrl: undefined,
  metacriticScore: undefined,
  ratingText: undefined,
  ratingPercent: undefined,
  ratingCount: undefined,
});

beforeEach(() => {
  clearCache();
});

describe('getFreeGamePages', () => {
  it('[ERROR] has no pages when Epic gives nothing away', async () => {
    vi.mocked(getEpicFreeGames).mockResolvedValue({ now: [], upcoming: [] });

    await expect(getFreeGamePages()).resolves.toEqual([]);
  });

  it('[SUCCESS] puts the games that are free now before the ones to come', async () => {
    const game = (id: string) => ({
      id,
      title: id,
      seller: undefined,
      url: undefined,
      imageUrl: undefined,
      startsAt: 1,
      endsAt: 2,
      normalPrice: undefined,
    });
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('a')],
      upcoming: [game('b')],
    });

    const pages = await getFreeGamePages();

    expect(pages.map(page => [page.game.id, page.isFreeNow])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });
});

describe('getDealPage', () => {
  it.each([0, 0.5, MAX_DEAL_PRICE + 1, Number.NaN])(
    '[ERROR] refuses the price %s',
    async price => {
      await expect(getDealPage(price)).rejects.toBeInstanceOf(UserError);
      expect(getSteamDeals).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] has no deal when nothing is on sale under the price', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([]);

    await expect(getDealPage(5, 3)).resolves.toEqual({
      maxPrice: 5,
      index: 0,
      total: 0,
      deal: undefined,
      details: undefined,
    });
    expect(getGame).not.toHaveBeenCalled();
  });

  it('[ERROR] shows the deal without details when Steam fails', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([deal('1')]);
    vi.mocked(getGame).mockRejectedValue(new Error('down'));

    await expect(getDealPage()).resolves.toMatchObject({
      deal: { steamAppId: '1' },
      details: undefined,
    });
  });

  it('[ERROR] does not ask Steam when the deal has no app id', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([deal(undefined)]);

    await expect(getDealPage()).resolves.toMatchObject({ details: undefined });
    expect(getGame).not.toHaveBeenCalled();
  });

  it.each([
    [-5, 0],
    [99, 2],
  ])('[ERROR] shows the nearest page for page %s', async (page, expected) => {
    vi.mocked(getSteamDeals).mockResolvedValue([
      deal(undefined),
      deal(undefined),
      deal(undefined),
    ]);

    await expect(getDealPage(15, page)).resolves.toMatchObject({
      index: expected,
      total: 3,
    });
  });

  it('[SUCCESS] looks for deals up to 15 dollars when no price is given', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([]);

    await expect(getDealPage()).resolves.toMatchObject({ maxPrice: 15 });
    expect(getSteamDeals).toHaveBeenCalledWith({
      maxPrice: 15,
      limit: DEALS_SHOWN,
    });
  });

  it('[SUCCESS] brings the details of the deal of the page from Steam, once', async () => {
    const details = { name: 'Two' } as SteamGame;
    vi.mocked(getSteamDeals).mockResolvedValue([deal('1'), deal('2')]);
    vi.mocked(getGame).mockResolvedValue(details);

    await expect(getDealPage(30, 1)).resolves.toMatchObject({
      maxPrice: 30,
      index: 1,
      total: 2,
      deal: { steamAppId: '2' },
      details,
    });
    await getDealPage(30, 1);
    expect(getGame).toHaveBeenCalledTimes(1);
    expect(getGame).toHaveBeenCalledWith('2');
  });
});
