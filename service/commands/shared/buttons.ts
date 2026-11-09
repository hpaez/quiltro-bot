import type { ButtonInteraction } from 'discord.js';
import { TICKET_BUTTON_PREFIX } from '../types/moderation.types';
import { MUSIC_BUTTON_PREFIX } from '../types/music.types';
import {
  ROLE_BUTTON_PREFIX,
  RSVP_BUTTON_PREFIX,
} from '../types/community.types';
import { handleEventButton } from './event-buttons';
import { handleMusicButton } from './music-buttons';
import { handleRoleButton } from './role-buttons';
import { handleTicketButton } from './ticket-buttons';

/** Who answers each kind of button, found by the start of its id. */
const HANDLERS: [string, (interaction: ButtonInteraction) => Promise<void>][] =
  [
    [MUSIC_BUTTON_PREFIX, handleMusicButton],
    [RSVP_BUTTON_PREFIX, handleEventButton],
    [ROLE_BUTTON_PREFIX, handleRoleButton],
    [TICKET_BUTTON_PREFIX, handleTicketButton],
  ];

/**
 * Sends a press on a button to whoever made it. A button nobody knows (from an old version, or
 * from another bot) is ignored.
 *
 * @param interaction - The press.
 */
export async function handleButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const handler = HANDLERS.find(([prefix]) =>
    interaction.customId.startsWith(prefix),
  );
  if (handler) await handler[1](interaction);
}
