import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  cancelReminder,
  createReminder,
  listReminders,
  MAX_REMINDER_TEXT,
} from '../business-logic/reminders';
import { discordTimestamp } from '../helper/date';
import { buildReminderListEmbed } from './embeds/community';

const TIME_OPTION = 'time';
const TEXT_OPTION = 'text';
const ID_OPTION = 'id';

/** Definition of the `/remind` slash command. */
export const data = new SlashCommandBuilder()
  .setName('remind')
  .setDescription('Ask Jarvis to remind you of something later')
  .addSubcommand(subcommand =>
    subcommand
      .setName('set')
      .setDescription('Create a reminder')
      .addStringOption(option =>
        option
          .setName(TIME_OPTION)
          .setDescription('In how much time: 30m, 2h, 1d, 1d12h...')
          .setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(TEXT_OPTION)
          .setDescription('What to remind you')
          .setRequired(true)
          .setMaxLength(MAX_REMINDER_TEXT),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand.setName('list').setDescription('See your pending reminders'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('cancel')
      .setDescription('Cancel a reminder')
      .addIntegerOption(option =>
        option
          .setName(ID_OPTION)
          .setDescription('Its number, shown by /remind list')
          .setRequired(true)
          .setMinValue(1),
      ),
  );

/**
 * Creates, lists or cancels the reminders of the user.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const userId = interaction.user.id;
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'list') {
    return interaction.editReply({
      embeds: [buildReminderListEmbed(listReminders(userId))],
    });
  }

  if (subcommand === 'cancel') {
    const id = interaction.options.getInteger(ID_OPTION, true);
    cancelReminder(userId, id);
    return interaction.editReply(`🗑️ Cancelé el recordatorio #${id}.`);
  }

  const reminder = createReminder({
    userId,
    channelId: interaction.channelId,
    span: interaction.options.getString(TIME_OPTION, true),
    text: interaction.options.getString(TEXT_OPTION, true),
    now: Date.now(),
  });

  return interaction.editReply(
    `⏰ Listo, te lo recuerdo ${discordTimestamp(reminder.dueAt, 'R')} (recordatorio #${reminder.id}).`,
  );
}
