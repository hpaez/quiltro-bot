import type { ChatInputCommandInteraction } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import {
  attachEventMessage,
  cancelServerEvent,
  createServerEvent,
  listUpcomingEvents,
  MAX_EVENT_CAPACITY,
  MAX_EVENT_DESCRIPTION,
  MAX_EVENT_TITLE,
  requireEvent,
  summarize,
} from '../business-logic/server-events';
import { logger } from '../helper/logger';
import { buildEventListEmbed, buildEventMessage } from './embeds/community';
import { canManageGuild, requireGuild } from './shared/guild';

const TITLE_OPTION = 'title';
const WHEN_OPTION = 'when';
const DESCRIPTION_OPTION = 'description';
const CAPACITY_OPTION = 'capacity';
const ID_OPTION = 'id';

/** Definition of the `/event` slash command. */
export const data = new SlashCommandBuilder()
  .setName('event')
  .setDescription('Plan an event and let members say if they come')
  .addSubcommand(subcommand =>
    subcommand
      .setName('create')
      .setDescription('Create an event with buttons to answer')
      .addStringOption(option =>
        option
          .setName(TITLE_OPTION)
          .setDescription('What is it?')
          .setRequired(true)
          .setMaxLength(MAX_EVENT_TITLE),
      )
      .addStringOption(option =>
        option
          .setName(WHEN_OPTION)
          .setDescription('Day and time in Chile: 25-12-2026 21:30')
          .setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(DESCRIPTION_OPTION)
          .setDescription('More details')
          .setMaxLength(MAX_EVENT_DESCRIPTION),
      )
      .addIntegerOption(option =>
        option
          .setName(CAPACITY_OPTION)
          .setDescription('Most people that can say yes')
          .setMinValue(1)
          .setMaxValue(MAX_EVENT_CAPACITY),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand.setName('list').setDescription('See the events that are coming'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('cancel')
      .setDescription('Cancel an event (its creator or a manager)')
      .addIntegerOption(option =>
        option
          .setName(ID_OPTION)
          .setDescription('Its number, shown in the event and in /event list')
          .setRequired(true)
          .setMinValue(1),
      ),
  );

/**
 * Creates, lists or cancels the events of the server.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'list') {
    return interaction.editReply({
      embeds: [buildEventListEmbed(listUpcomingEvents(guild.id, Date.now()))],
    });
  }

  if (subcommand === 'cancel') {
    const event = cancelServerEvent(
      interaction.options.getInteger(ID_OPTION, true),
      interaction.user.id,
      canManageGuild(interaction),
    );
    await refreshEventMessage(
      interaction,
      event.channelId,
      event.messageId,
      event.id,
    );
    return interaction.editReply(`🚫 Cancelé el evento **${event.title}**.`);
  }

  const summary = createServerEvent(
    {
      guildId: guild.id,
      channelId: interaction.channelId,
      creatorId: interaction.user.id,
      title: interaction.options.getString(TITLE_OPTION, true),
      when: interaction.options.getString(WHEN_OPTION, true),
      description: interaction.options.getString(DESCRIPTION_OPTION),
      capacity: interaction.options.getInteger(CAPACITY_OPTION),
    },
    Date.now(),
  );
  const message = await interaction.editReply(buildEventMessage(summary));
  attachEventMessage(summary.event.id, message.id);

  return message;
}

/**
 * Redraws the message of a cancelled event so nobody answers it. It is best effort: the message
 * may be gone.
 *
 * @param interaction - The command.
 * @param channelId - Where the event was posted.
 * @param messageId - Its message.
 * @param eventId - The event.
 */
async function refreshEventMessage(
  interaction: ChatInputCommandInteraction,
  channelId: string,
  messageId: string | null,
  eventId: number,
): Promise<void> {
  if (!messageId) return;

  try {
    const channel = await interaction.client.channels.fetch(channelId);
    if (!channel?.isTextBased()) return;

    const message = await channel.messages.fetch(messageId);
    await message.edit(buildEventMessage(summarize(requireEvent(eventId))));
  } catch (error) {
    logger.warn(`Could not update the message of event #${eventId}`, error);
  }
}
