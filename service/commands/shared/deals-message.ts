import type { InteractionEditReplyOptions } from 'discord.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import type { DealPage } from '../../business-logic/types/feeds.types';
import { buildDealPageEmbed } from '../embeds/feeds';
import { DEALS_BUTTON_PREFIX } from '../types/deals.types';
import { t } from '../../i18n/i18n';

/**
 * Builds the buttons under a page: back, forward and the page of the game in Steam.
 * Back and forward cannot be pressed at the ends. The price goes in the id so the
 * press looks for the same deals.
 *
 * @param page - The page on screen.
 * @param url - The page of the game in Steam.
 * @returns The row of buttons.
 */
function buildPageButtons(
  { maxPrice, index, total }: DealPage,
  url: string,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${DEALS_BUTTON_PREFIX}${maxPrice}:${index - 1}`)
      .setLabel(t({ id: 'common.previous' }))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index === 0),
    new ButtonBuilder()
      .setCustomId(`${DEALS_BUTTON_PREFIX}${maxPrice}:${index + 1}`)
      .setLabel(t({ id: 'common.next' }))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index >= total - 1),
    new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setLabel(t({ id: 'common.viewOn', params: { site: 'Steam' } }))
      .setEmoji('🛒')
      .setURL(url),
  );
}

/**
 * Builds the reply of `/deals` on one page: the deal of that page and the buttons to go
 * back and forward.
 *
 * @param page - The page to show.
 * @returns The message, ready for `editReply` or to update the one with the buttons.
 */
export function buildDealsMessage(page: DealPage): InteractionEditReplyOptions {
  return {
    embeds: [buildDealPageEmbed(page)],
    components: page.deal ? [buildPageButtons(page, page.deal.url)] : [],
  };
}
