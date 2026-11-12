import type { ButtonInteraction } from 'discord.js';
import { getDealPage } from '../../business-logic/offers';
import { DEALS_BUTTON_PREFIX } from '../types/deals.types';
import { replyToButtonError } from './button-error';
import { buildDealsMessage } from './deals-message';

const PAGE_BUTTON = new RegExp(
  `^${DEALS_BUTTON_PREFIX}(\\d+(?:\\.\\d+)?):(-?\\d+)$`,
);

/**
 * Turns the page of `/deals` in the same message. A button that is not one of these is
 * ignored.
 *
 * @param interaction - The press.
 */
export async function handleDealsButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const match = PAGE_BUTTON.exec(interaction.customId);
  if (!match) {
    return;
  }

  try {
    const page = await getDealPage(Number(match[1]), Number(match[2]));
    await interaction.update(buildDealsMessage(page));
  } catch (error) {
    await replyToButtonError(interaction, error, '/deals');
  }
}
