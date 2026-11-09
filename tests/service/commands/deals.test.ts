import { describe, expect, it, vi } from 'vitest';
import { findSteamDeals } from '../../../service/business-logic/offers';
import * as deals from '../../../service/commands/deals';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/offers', () => ({
  MAX_DEAL_PRICE: 60,
  findSteamDeals: vi.fn(),
}));

describe('/deals', () => {
  it('[SUCCESS] looks for deals with the default price when none is given', async () => {
    vi.mocked(findSteamDeals).mockResolvedValue({ maxPrice: 15, deals: [] });
    const { interaction, editReply } = fakeOptionsInteraction();

    await deals.execute(interaction);

    expect(findSteamDeals).toHaveBeenCalledWith(undefined);
    expect(editReply).toHaveBeenCalledWith({ embeds: [expect.anything()] });
  });

  it('[SUCCESS] looks for deals up to the price that was asked', async () => {
    vi.mocked(findSteamDeals).mockResolvedValue({ maxPrice: 25, deals: [] });
    const { interaction } = fakeOptionsInteraction({ 'max-price': 25 });

    await deals.execute(interaction);

    expect(findSteamDeals).toHaveBeenCalledWith(25);
  });
});
