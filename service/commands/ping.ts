import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';

/** Definition of the `/ping` slash command. */
export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Replies with Pong!');

/**
 * Replies with a pong.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export const execute = (interaction: ChatInputCommandInteraction) =>
  interaction.editReply('Pong! chupenla hijos del pico mio');
