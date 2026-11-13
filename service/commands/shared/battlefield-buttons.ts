import type { ButtonInteraction } from 'discord.js';
import { MessageFlags } from 'discord.js';
import { getBattlefieldPlayer } from '../../business-logic/battlefield';
import type { BattlefieldView } from '../../business-logic/types/battlefield.types';
import { UserError } from '../../helper/errors';
import { logger } from '../../helper/logger';
import type { BattlefieldGame } from '../../integrations/types/gametools.types';
import { BATTLEFIELD_BUTTON_PREFIX } from '../types/battlefield.types';
import { buildBattlefieldMessage } from './battlefield-message';
import { buildErrorReply } from './error-reply';

const VIEWS: ReadonlySet<string> = new Set([
  'summary',
  'weapons',
  'vehicles',
  'classes',
]);

const GAMES: ReadonlySet<string> = new Set(['bf3', 'bf4', 'bf1', 'bfv', 'bf6']);

const BUTTON_ERROR_MESSAGE =
  '💥 Algo se rompió con ese botón. Ya quedó anotado, prueba otra vez.';

/**
 * Tells only who pressed the button that it failed. The press was already
 * acknowledged, so the message goes as a follow-up.
 *
 * @param interaction - The press.
 * @param error - What was thrown.
 */
async function reportError(
  interaction: ButtonInteraction,
  error: unknown,
): Promise<void> {
  if (!(error instanceof UserError)) {
    logger.error('Button of /battlefield failed', error);
  }

  try {
    const reply = await buildErrorReply(
      error,
      'battlefield',
      BUTTON_ERROR_MESSAGE,
    );
    await interaction.followUp({ ...reply, flags: MessageFlags.Ephemeral });
  } catch (replyError) {
    logger.error('Could not answer a button of /battlefield', replyError);
  }
}

/**
 * Switches the reply of `/battlefield stats` to the view of the pressed button,
 * in the same message. A button that is not one of these, or is malformed, is ignored.
 *
 * @param interaction - The press.
 */
export async function handleBattlefieldButton(
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(BATTLEFIELD_BUTTON_PREFIX)) {
    return;
  }

  const [view = '', game = '', ...rest] = interaction.customId
    .slice(BATTLEFIELD_BUTTON_PREFIX.length)
    .split(':');
  const name = rest.join(':');
  if (!VIEWS.has(view) || !GAMES.has(game) || !name) {
    return;
  }

  try {
    await interaction.deferUpdate();
    const player = await getBattlefieldPlayer(name, game as BattlefieldGame);
    await interaction.editReply(
      await buildBattlefieldMessage(
        interaction.client,
        player,
        view as BattlefieldView,
      ),
    );
  } catch (error) {
    await reportError(interaction, error);
  }
}
