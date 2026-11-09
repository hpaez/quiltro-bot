import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { buildAvatarEmbed } from './embeds/community';

const USER_OPTION = 'user';
const AVATAR_SIZE = 1024;

/** Definition of the `/avatar` slash command. */
export const data = new SlashCommandBuilder()
  .setName('avatar')
  .setDescription('Show the picture of a member in full size')
  .addUserOption(option =>
    option.setName(USER_OPTION).setDescription('Member (you by default)'),
  );

/**
 * Shows the picture of a user.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const user = interaction.options.getUser(USER_OPTION) ?? interaction.user;

  return interaction.editReply({
    embeds: [
      buildAvatarEmbed(
        user.displayName,
        user.displayAvatarURL({ size: AVATAR_SIZE, extension: 'png' }),
      ),
    ],
  });
}
