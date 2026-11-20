import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { createRateLimiter } from '../../helper/rate-limit';
import { t } from '../../i18n/i18n';
import { BATTLEFIELD_BUTTON_PREFIX } from '../types/battlefield.types';
import { DEALS_BUTTON_PREFIX } from '../types/deals.types';
import { FREEGAMES_BUTTON_PREFIX } from '../types/freegames.types';
import { MUSIC_BUTTON_PREFIX } from '../types/music.types';
import { handleBattlefieldButton } from './battlefield-buttons';
import { handleDealsButton } from './deals-buttons';
import { handleFreeGamesButton } from './freegames-buttons';
import { handleMusicButton } from './music-buttons';

/** Presses of one kind of button a user gets in {@link BUTTON_WINDOW_MS}. */
export const BUTTON_USES_PER_WINDOW = 10;
const BUTTON_WINDOW_MS = 30_000;
const MAX_TRACKED_USERS = 5000;

const buttonLimiter = createRateLimiter({
  limit: BUTTON_USES_PER_WINDOW,
  windowMs: BUTTON_WINDOW_MS,
  maxKeys: MAX_TRACKED_USERS,
});

/**
 * Message for a user who presses buttons too fast.
 *
 * @param waitMs - Milliseconds until they can press again.
 * @returns The message.
 */
const slowDownMessage = (waitMs: number): string =>
  t({
    id: 'common.buttonsSlowDown',
    params: { seconds: Math.ceil(waitMs / 1000) },
  });

const HANDLERS: [string, (interaction: ButtonInteraction) => Promise<void>][] =
  [
    [MUSIC_BUTTON_PREFIX, handleMusicButton],
    [BATTLEFIELD_BUTTON_PREFIX, handleBattlefieldButton],
    [FREEGAMES_BUTTON_PREFIX, handleFreeGamesButton],
    [DEALS_BUTTON_PREFIX, handleDealsButton],
  ];

/**
 * Sends a press on a button to whoever made it. A button nobody knows (from an old version, or
 * from another bot) is ignored. A user who presses one kind of button more than
 * {@link BUTTON_USES_PER_WINDOW} times in 30 seconds is asked to wait, so nobody can use up
 * the limits of the external APIs the buttons call.
 *
 * @param interaction - The press.
 */
export async function handleButton(
  interaction: ButtonInteraction,
): Promise<void> {
  const handler = HANDLERS.find(([prefix]) =>
    interaction.customId.startsWith(prefix),
  );
  if (!handler) {
    return;
  }

  const [prefix, handle] = handler;
  const waitMs = buttonLimiter.take(`${interaction.user.id}:${prefix}`);
  if (waitMs > 0) {
    await interaction.reply({
      content: slowDownMessage(waitMs),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  await handle(interaction);
}
