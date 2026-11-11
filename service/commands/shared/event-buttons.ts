import type { ButtonInteraction } from 'discord.js';
import { answerEvent } from '../../business-logic/server-events';
import type { RsvpStatus } from '../../database/types/community-store.types';
import { buildEventMessage } from '../embeds/community';
import { RSVP_BUTTON_PREFIX } from '../types/community.types';
import { replyToButtonError } from './button-error';

const RSVP_BUTTON = new RegExp(`^${RSVP_BUTTON_PREFIX}(\\d+):(yes|maybe|no)$`);

/**
 * Records the answer of whoever pressed a button under an event, and redraws the event.
 * A button that is not one of these is ignored.
 *
 * @param interaction - The press.
 */
export async function handleEventButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const match = RSVP_BUTTON.exec(interaction.customId);
  if (!match) {
    return;
  }

  try {
    const summary = answerEvent(
      Number(match[1]),
      interaction.user.id,
      match[2] as RsvpStatus,
      Date.now(),
    );
    await interaction.update(buildEventMessage(summary));
  } catch (error) {
    await replyToButtonError(interaction, error, 'an event');
  }
}
