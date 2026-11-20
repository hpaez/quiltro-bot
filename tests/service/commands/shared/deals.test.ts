import type { ButtonInteraction } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { getDealPage } from '../../../../service/business-logic/offers';
import type { DealPage } from '../../../../service/business-logic/types/feeds.types';
import { handleButton } from '../../../../service/commands/shared/buttons';
import { handleDealsButton } from '../../../../service/commands/shared/deals-buttons';
import { buildDealsMessage } from '../../../../service/commands/shared/deals-message';
import { UserError } from '../../../../service/helper/errors';

vi.mock('../../../../service/business-logic/offers');
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/**
 * A page of `/deals`.
 *
 * @param index - The page, from 0.
 * @returns The page, out of 3 deals up to 15 dollars.
 */
const page = (index: number): DealPage => ({
  maxPrice: 15,
  index,
  total: 3,
  deal: {
    title: `Game ${index}`,
    salePrice: 5,
    normalPrice: 10,
    savings: 50,
    steamAppId: String(index),
    url: `https://store.test/${index}`,
    thumbnailUrl: undefined,
    metacriticScore: undefined,
    ratingText: undefined,
    ratingPercent: undefined,
    ratingCount: undefined,
  },
  details: undefined,
});

interface Sent {
  embeds: { toJSON: () => { title?: string } }[];
  components: {
    toJSON: () => {
      components: { custom_id?: string; disabled?: boolean; url?: string }[];
    };
  }[];
}

/**
 * Reads the buttons of a message.
 *
 * @param message - The message.
 * @returns Id (or link) and disabled flag of each button.
 */
const buttons = (message: unknown) =>
  (message as Sent).components[0]
    ?.toJSON()
    .components.map(button => [
      button.custom_id ?? button.url,
      button.disabled,
    ]);

/**
 * A press on a button with the given id.
 *
 * @param customId - Id of the button.
 * @returns The press and the functions that record how it was answered.
 */
function press(customId: string) {
  const update = vi.fn((message: unknown) => Promise.resolve(message));
  const reply = vi.fn(() => Promise.resolve());
  const interaction = {
    customId,
    user: { id: 'user-1' },
    update,
    reply,
  } as unknown as ButtonInteraction;

  return { interaction, update, reply };
}

describe('buildDealsMessage', () => {
  it('[ERROR] has no buttons when there are no deals', () => {
    const message = buildDealsMessage({
      maxPrice: 15,
      index: 0,
      total: 0,
      deal: undefined,
      details: undefined,
    });

    expect(message.components).toEqual([]);
  });

  it('[SUCCESS] shows the first page with back disabled and the link to Steam', () => {
    expect(buttons(buildDealsMessage(page(0)))).toEqual([
      ['deals:15:-1', true],
      ['deals:15:1', false],
      ['https://store.test/0', undefined],
    ]);
  });

  it('[SUCCESS] shows the last page with forward disabled', () => {
    expect(buttons(buildDealsMessage(page(2)))?.slice(0, 2)).toEqual([
      ['deals:15:1', false],
      ['deals:15:3', true],
    ]);
  });
});

describe('handleDealsButton', () => {
  it('[ERROR] ignores a button that is not a page', async () => {
    const { interaction, update } = press('deals:next');

    await handleDealsButton(interaction);

    expect(update).not.toHaveBeenCalled();
    expect(getDealPage).not.toHaveBeenCalled();
  });

  it('[ERROR] tells only who pressed when the deals fail', async () => {
    vi.mocked(getDealPage).mockRejectedValue(new UserError('🛠️ CheapShark'));
    const { interaction, reply } = press('deals:15:1');

    await handleDealsButton(interaction);

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: '🛠️ CheapShark' }),
    );
  });

  it('[SUCCESS] turns to the page of the button with the same price, in the same message', async () => {
    vi.mocked(getDealPage).mockResolvedValue(page(1));
    const { interaction, update } = press('deals:12.5:1');

    await handleButton(interaction);

    expect(getDealPage).toHaveBeenCalledWith(12.5, 1);
    expect((update.mock.calls[0]?.[0] as Sent).embeds[0]?.toJSON().title).toBe(
      'Game 1',
    );
  });
});
