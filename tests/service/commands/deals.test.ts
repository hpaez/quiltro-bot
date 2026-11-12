import { describe, expect, it, vi } from 'vitest';
import { getDealPage } from '../../../service/business-logic/offers';
import * as deals from '../../../service/commands/deals';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/offers', () => ({
  MAX_DEAL_PRICE: 60,
  getDealPage: vi.fn(),
}));

const empty = {
  maxPrice: 15,
  index: 0,
  total: 0,
  deal: undefined,
  details: undefined,
};

describe('/deals', () => {
  it('[SUCCESS] shows the first deal with the default price when none is given', async () => {
    vi.mocked(getDealPage).mockResolvedValue(empty);
    const { interaction, editReply } = fakeOptionsInteraction();

    await deals.execute(interaction);

    expect(getDealPage).toHaveBeenCalledWith(undefined);
    expect(editReply).toHaveBeenCalledWith({
      embeds: [expect.anything()],
      components: [],
    });
  });

  it('[SUCCESS] looks for deals up to the price that was asked', async () => {
    vi.mocked(getDealPage).mockResolvedValue({ ...empty, maxPrice: 25 });
    const { interaction } = fakeOptionsInteraction({ 'max-price': 25 });

    await deals.execute(interaction);

    expect(getDealPage).toHaveBeenCalledWith(25);
  });
});
