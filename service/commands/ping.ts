import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Replies with Pong!');

export const execute = (interaction: ChatInputCommandInteraction) =>
  interaction.editReply('Pong! chupenla hijos del pico mio');
