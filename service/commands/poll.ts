import type { ChatInputCommandInteraction } from 'discord.js';
import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { UserError } from '../helper/errors';
import { t } from '../i18n/i18n';
import { requirePermission } from './shared/guild';

const QUESTION_OPTION = 'question';
const DURATION_OPTION = 'hours';
const MULTIPLE_OPTION = 'multiple';
const ANSWER_OPTIONS = [
  'option1',
  'option2',
  'option3',
  'option4',
  'option5',
  'option6',
  'option7',
  'option8',
  'option9',
  'option10',
] as const;
const QUESTION_LENGTH = 300;
const ANSWER_LENGTH = 55;
const DEFAULT_HOURS = 24;
const HOUR_CHOICES = [1, 4, 8, 24, 72, 168] as const;

const builder = new SlashCommandBuilder()
  .setName('poll')
  .setDescription('Create a poll that everybody in the channel can vote on')
  .setDefaultMemberPermissions(PermissionFlagsBits.SendPolls)
  .addStringOption(option =>
    option
      .setName(QUESTION_OPTION)
      .setDescription('What do you want to ask?')
      .setRequired(true)
      .setMaxLength(QUESTION_LENGTH),
  );
ANSWER_OPTIONS.forEach((name, index) => {
  builder.addStringOption(option =>
    option
      .setName(name)
      .setDescription(`Answer number ${index + 1}`)
      .setRequired(index < 2)
      .setMaxLength(ANSWER_LENGTH),
  );
});
builder
  .addIntegerOption(option =>
    option
      .setName(DURATION_OPTION)
      .setDescription('How long it stays open (24 hours by default)')
      .addChoices(
        ...HOUR_CHOICES.map(hours => ({
          name:
            hours === 168
              ? '1 week'
              : hours === 1
                ? '1 hour'
                : `${hours} hours`,
          value: hours,
        })),
      ),
  )
  .addBooleanOption(option =>
    option
      .setName(MULTIPLE_OPTION)
      .setDescription('Let people pick more than one answer'),
  );

export const data = builder;

/**
 * Creates a native poll of Discord, which counts the votes by itself. Private chats
 * have no permissions, so only servers check it.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The poll, sent as a follow-up of the reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  if (interaction.guildId) {
    requirePermission(interaction, PermissionFlagsBits.SendPolls);
  }

  const answers = ANSWER_OPTIONS.map(name =>
    interaction.options.getString(name),
  )
    .filter((text): text is string => text !== null)
    .map(text => text.trim())
    .filter(text => text.length > 0);
  if (new Set(answers.map(text => text.toLowerCase())).size < 2) {
    throw new UserError(t({ id: 'poll.needsTwoAnswers' }));
  }

  await interaction.editReply(t({ id: 'poll.created' }));
  return interaction.followUp({
    poll: {
      question: { text: interaction.options.getString(QUESTION_OPTION, true) },
      answers: answers.map(text => ({ text })),
      duration:
        interaction.options.getInteger(DURATION_OPTION) ?? DEFAULT_HOURS,
      allowMultiselect:
        interaction.options.getBoolean(MULTIPLE_OPTION) ?? false,
    },
  });
}
