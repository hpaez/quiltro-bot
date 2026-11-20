import type { InteractionEditReplyOptions } from 'discord.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type { FreeGamePage } from '../../business-logic/types/feeds.types';
import { buildFreeGamePageEmbed } from '../embeds/feeds';
import { FREEGAMES_BUTTON_PREFIX } from '../types/freegames.types';
import { t } from '../../i18n/i18n';

const EMPTY_COLOR = 0x2a2a2a;

/**
 * Builds the buttons under a page: back, forward and the page of the game in
 * the store. Back and forward cannot be pressed at the ends.
 *
 * @param pages - Every page.
 * @param index - The page on screen, from 0.
 * @returns The row of buttons.
 */
function buildPageButtons(
  pages: FreeGamePage[],
  index: number,
): ActionRowBuilder<ButtonBuilder> {
  const buttons = [
    new ButtonBuilder()
      .setCustomId(`${FREEGAMES_BUTTON_PREFIX}${index - 1}`)
      .setLabel(t({ id: 'common.previous' }))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index === 0),
    new ButtonBuilder()
      .setCustomId(`${FREEGAMES_BUTTON_PREFIX}${index + 1}`)
      .setLabel(t({ id: 'common.next' }))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(index >= pages.length - 1),
  ];

  const url = pages[index]?.game.url;
  if (url) {
    buttons.push(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel(t({ id: 'common.viewOn', params: { site: 'Epic Games' } }))
        .setEmoji('🎁')
        .setURL(url),
    );
  }

  return new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);
}

/**
 * Builds the reply of `/freegames` on one page: the game of that page and
 * the buttons to go back and forward. A page past either end shows the nearest one.
 *
 * @param pages - Every free game, one per page.
 * @param page - The page to show, from 0.
 * @returns The message, ready for `editReply` or to update the one with the buttons.
 */
export function buildFreeGamesMessage(
  pages: FreeGamePage[],
  page: number,
): InteractionEditReplyOptions {
  const index = Math.min(Math.max(page, 0), pages.length - 1);
  const current = pages[index];
  if (!current) {
    return {
      embeds: [
        new EmbedBuilder()
          .setColor(EMPTY_COLOR)
          .setTitle(t({ id: 'feeds.freeGamesTitle' }))
          .setDescription(t({ id: 'feeds.noFreeGames' })),
      ],
      components: [],
    };
  }

  return {
    embeds: [buildFreeGamePageEmbed(current, index + 1, pages.length)],
    components: [buildPageButtons(pages, index)],
  };
}
