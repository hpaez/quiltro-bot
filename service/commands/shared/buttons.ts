import type { ButtonInteraction } from 'discord.js';
import { BATTLEFIELD_BUTTON_PREFIX } from '../types/battlefield.types';
import { DEALS_BUTTON_PREFIX } from '../types/deals.types';
import { FREEGAMES_BUTTON_PREFIX } from '../types/freegames.types';
import { MUSIC_BUTTON_PREFIX } from '../types/music.types';
import { ROLE_BUTTON_PREFIX } from '../types/community.types';
import { handleBattlefieldButton } from './battlefield-buttons';
import { handleDealsButton } from './deals-buttons';
import { handleFreeGamesButton } from './freegames-buttons';
import { handleMusicButton } from './music-buttons';
import { handleRoleButton } from './role-buttons';

const HANDLERS: [string, (interaction: ButtonInteraction) => Promise<void>][] =
  [
    [MUSIC_BUTTON_PREFIX, handleMusicButton],
    [ROLE_BUTTON_PREFIX, handleRoleButton],
    [BATTLEFIELD_BUTTON_PREFIX, handleBattlefieldButton],
    [FREEGAMES_BUTTON_PREFIX, handleFreeGamesButton],
    [DEALS_BUTTON_PREFIX, handleDealsButton],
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
  if (handler) {
    await handler[1](interaction);
  }
}
