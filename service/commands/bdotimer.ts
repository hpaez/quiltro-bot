import type { ChatInputCommandInteraction } from 'discord.js';
import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  BOSS_MINUTES_RANGE,
  disableBossAlerts,
  enableBossAlerts,
  getBossSchedule,
  nextSpawns,
} from '../business-logic/bdo-boss';
import { UserError } from '../helper/errors';
import { buildBossEmbed } from './embeds/feeds';
import { requireGuild, requirePermission } from './shared/guild';

const CHANNEL_OPTION = 'channel';
const ROLE_OPTION = 'role';
const MINUTES_OPTION = 'minutes';
const SPAWNS_SHOWN = 5;

/** Definition of the `/bdotimer` slash command. */
export const data = new SlashCommandBuilder()
  .setName('bdotimer')
  .setDescription('World boss timers of Black Desert Online')
  .addSubcommand(subcommand =>
    subcommand.setName('next').setDescription('See the next bosses'),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('subscribe')
      .setDescription('Alert before the bosses appear (needs Manage Server)')
      .addChannelOption(option =>
        option
          .setName(CHANNEL_OPTION)
          .setDescription('Channel for the alerts (this one by default)')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
          ),
      )
      .addRoleOption(option =>
        option.setName(ROLE_OPTION).setDescription('Role to ping'),
      )
      .addIntegerOption(option =>
        option
          .setName(MINUTES_OPTION)
          .setDescription('Minutes before the spawn (15 by default)')
          .setMinValue(BOSS_MINUTES_RANGE.min)
          .setMaxValue(BOSS_MINUTES_RANGE.max),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('unsubscribe')
      .setDescription('Stop the alerts (needs Manage Server)'),
  );

/**
 * Shows the next bosses, or turns the alerts on or off.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'unsubscribe') {
    const guild = requireGuild(interaction);
    requirePermission(interaction, PermissionFlagsBits.ManageGuild);
    disableBossAlerts(guild.id);
    return interaction.editReply('🐉 Listo: ya no aviso de los jefes.');
  }

  const schedule = getBossSchedule();
  if (!schedule) {
    throw new UserError(
      '🗓️ Los horarios de jefes no están cargados. El dueño del bot debe apuntar BDO_BOSS_SCHEDULE_FILE a un JSON con el horario de tu servidor (hay un ejemplo en examples/bdo-boss-schedule.example.json).',
    );
  }

  if (subcommand === 'subscribe') {
    const guild = requireGuild(interaction);
    requirePermission(interaction, PermissionFlagsBits.ManageGuild);
    const settings = enableBossAlerts(guild.id, {
      channelId:
        interaction.options.getChannel(CHANNEL_OPTION)?.id ??
        interaction.channelId,
      roleId: interaction.options.getRole(ROLE_OPTION)?.id,
      minutes: interaction.options.getInteger(MINUTES_OPTION),
    });

    return interaction.editReply(
      `🐉 Listo: avisaré en <#${settings.channelId}> ${settings.minutes} minutos antes de cada jefe.`,
    );
  }

  return interaction.editReply({
    embeds: [
      buildBossEmbed(
        nextSpawns(Date.now(), schedule, SPAWNS_SHOWN),
        schedule.timeZone,
      ),
    ],
  });
}
