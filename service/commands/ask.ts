import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { askAi, MAX_QUESTION } from '../business-logic/ai';
import { buildAiEmbed } from './embeds/ai';

const QUESTION_OPTION = 'question';

export const data = new SlashCommandBuilder()
  .setName('ask')
  .setDescription('Ask the AI something')
  .addStringOption(option =>
    option
      .setName(QUESTION_OPTION)
      .setDescription('What do you want to know?')
      .setRequired(true)
      .setMaxLength(MAX_QUESTION),
  );

/**
 * Answers a question with the AI (Gemini).
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const answer = await askAi({
    userId: interaction.user.id,
    question: interaction.options.getString(QUESTION_OPTION, true),
    now: Date.now(),
  });

  return interaction.editReply({
    embeds: [buildAiEmbed(answer)],
    allowedMentions: { parse: [] },
  });
}
