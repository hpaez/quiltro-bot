import type { ButtonInteraction } from 'discord.js';
import { getFreeGamePages } from '../../business-logic/offers';
import { FREEGAMES_BUTTON_PREFIX } from '../types/freegames.types';
import { replyToButtonError } from './button-error';
import { buildFreeGamesMessage } from './freegames-message';

const PAGE_BUTTON = new RegExp(`^${FREEGAMES_BUTTON_PREFIX}(-?\\d+)$`);

/**
 * Turns the page of `/freegames now` in the same message. A button that is not
 * one of these is ignored.
 *
 * @param interaction - The press.
 */
export async function handleFreeGamesButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const match = PAGE_BUTTON.exec(interaction.customId);
  if (!match) {
    return;
  }

  try {
    const pages = await getFreeGamePages();
    await interaction.update(buildFreeGamesMessage(pages, Number(match[1])));
  } catch (error) {
    await replyToButtonError(interaction, error, '/freegames');
  }
}
