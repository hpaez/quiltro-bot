import { describe, expect, it, vi } from 'vitest';
import {
  DEALS_SHOWN,
  findSteamDeals,
  getFreeGamePages,
  MAX_DEAL_PRICE,
} from '../../../service/business-logic/offers';
import { UserError } from '../../../service/helper/errors';
import { getSteamDeals } from '../../../service/integrations/cheapshark';
import { getEpicFreeGames } from '../../../service/integrations/epicgames';

vi.mock('../../../service/integrations/cheapshark');
vi.mock('../../../service/integrations/epicgames');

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

describe('findSteamDeals', () => {
  it.each([0, 0.5, MAX_DEAL_PRICE + 1, Number.NaN])(
    '[ERROR] refuses the price %s',
    async price => {
      await expect(findSteamDeals(price)).rejects.toBeInstanceOf(UserError);
      expect(getSteamDeals).not.toHaveBeenCalled();
    },
  );

  it('[SUCCESS] looks for deals up to 15 dollars when no price is given', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([]);

    await expect(findSteamDeals()).resolves.toEqual({
      maxPrice: 15,
      deals: [],
    });
    expect(getSteamDeals).toHaveBeenCalledWith({
      maxPrice: 15,
      limit: DEALS_SHOWN,
    });
  });

  it('[SUCCESS] looks for deals up to the price that was asked', async () => {
    vi.mocked(getSteamDeals).mockResolvedValue([]);

    await expect(findSteamDeals(30)).resolves.toMatchObject({ maxPrice: 30 });
    expect(getSteamDeals).toHaveBeenCalledWith({
      maxPrice: 30,
      limit: DEALS_SHOWN,
    });
  });
});
