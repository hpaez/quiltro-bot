import type { ChatInputCommandInteraction, GuildMember } from 'discord.js';
import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';
import {
  cleanReason,
  historyOf,
  MAX_REASON,
  parseTimeoutSpan,
  recordCase,
  setLogChannel,
} from '../business-logic/moderation';
import { formatSpan } from '../helper/duration';
import { NotFoundError, UserError } from '../helper/errors';
import { buildCaseEmbed, buildHistoryEmbed } from './embeds/moderation';
import { requireGuild, requirePermission } from './shared/guild';
import {
  checkTarget,
  fetchMember,
  perform,
  postCaseLog,
  tellUser,
} from './shared/moderation';

const USER_OPTION = 'user';
const REASON_OPTION = 'reason';
const TIME_OPTION = 'time';
const DAYS_OPTION = 'delete-days';
const AMOUNT_OPTION = 'amount';
const CHANNEL_OPTION = 'channel';
const SECONDS_PER_DAY = 86_400;
const MAX_PURGE = 100;

/** Definition of the `/mod` slash command. */
export const data = new SlashCommandBuilder()
  .setName('mod')
  .setDescription('Moderation tools')
  .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
  .addSubcommand(subcommand =>
    subcommand
      .setName('warn')
      .setDescription('Warn a member')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(REASON_OPTION)
          .setDescription('Why')
          .setRequired(true)
          .setMaxLength(MAX_REASON),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('warnings')
      .setDescription('See the moderation history of a member')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('timeout')
      .setDescription('Mute a member for a while')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(TIME_OPTION)
          .setDescription('For how long: 30m, 2h, 1d... (up to 28d)')
          .setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(REASON_OPTION)
          .setDescription('Why')
          .setMaxLength(MAX_REASON),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('untimeout')
      .setDescription('End the timeout of a member')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('kick')
      .setDescription('Kick a member out of the server')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(REASON_OPTION)
          .setDescription('Why')
          .setMaxLength(MAX_REASON),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('ban')
      .setDescription('Ban a user')
      .addUserOption(option =>
        option.setName(USER_OPTION).setDescription('Who').setRequired(true),
      )
      .addStringOption(option =>
        option
          .setName(REASON_OPTION)
          .setDescription('Why')
          .setMaxLength(MAX_REASON),
      )
      .addIntegerOption(option =>
        option
          .setName(DAYS_OPTION)
          .setDescription('Days of their messages to delete (0 to 7)')
          .setMinValue(0)
          .setMaxValue(7),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('purge')
      .setDescription('Delete the latest messages of this channel')
      .addIntegerOption(option =>
        option
          .setName(AMOUNT_OPTION)
          .setDescription('How many (1 to 100)')
          .setRequired(true)
          .setMinValue(1)
          .setMaxValue(MAX_PURGE),
      )
      .addUserOption(option =>
        option
          .setName(USER_OPTION)
          .setDescription('Only the messages of this person'),
      ),
  )
  .addSubcommand(subcommand =>
    subcommand
      .setName('log')
      .setDescription('Choose the channel where the actions are written')
      .addChannelOption(option =>
        option
          .setName(CHANNEL_OPTION)
          .setDescription('Channel (leave empty to stop writing them)')
          .addChannelTypes(
            ChannelType.GuildText,
            ChannelType.GuildAnnouncement,
          ),
      ),
  );

/** The permission each subcommand asks for, on top of the one that shows the command. */
const PERMISSIONS: Record<string, bigint> = {
  warn: PermissionFlagsBits.ModerateMembers,
  warnings: PermissionFlagsBits.ModerateMembers,
  timeout: PermissionFlagsBits.ModerateMembers,
  untimeout: PermissionFlagsBits.ModerateMembers,
  kick: PermissionFlagsBits.KickMembers,
  ban: PermissionFlagsBits.BanMembers,
  purge: PermissionFlagsBits.ManageMessages,
  log: PermissionFlagsBits.ManageGuild,
};

/**
 * Moderates the server: warns, mutes, kicks, bans, cleans messages and keeps the history.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const subcommand = interaction.options.getSubcommand();
  requirePermission(
    interaction,
    PERMISSIONS[subcommand] ?? PermissionFlagsBits.Administrator,
  );

  if (subcommand === 'log') {
    const channel = interaction.options.getChannel(CHANNEL_OPTION);
    setLogChannel(guild.id, channel?.id ?? null);
    return interaction.editReply(
      channel
        ? `🗂️ Escribiré las acciones de moderación en <#${channel.id}>.`
        : '🗂️ Ya no escribo las acciones de moderación en ningún canal.',
    );
  }

  if (subcommand === 'purge') {
    return purge(interaction);
  }

  const target = interaction.options.getUser(USER_OPTION, true);

  if (subcommand === 'warnings') {
    const { cases, total, warnings } = historyOf(guild.id, target.id);
    return interaction.editReply({
      embeds: [buildHistoryEmbed(cases, total, warnings, target.id)],
      allowedMentions: { parse: [] },
    });
  }

  const reason = cleanReason(interaction.options.getString(REASON_OPTION));
  const member = await fetchMember(guild, target.id);
  checkTarget(interaction, guild, target, member);

  const because = reason ? ` Razón: ${reason}` : '';
  let caseReason = reason;

  if (subcommand === 'warn') {
    await tellUser(
      target,
      `⚠️ Recibiste una advertencia en **${guild.name}**.${because}`,
    );
  } else if (subcommand === 'timeout') {
    const span = parseTimeoutSpan(
      interaction.options.getString(TIME_OPTION, true),
    );
    const present = requireMember(member);
    await perform(() => present.timeout(span, reason));
    await tellUser(
      target,
      `🔇 Te aislaron en **${guild.name}** por ${formatSpan(span)}.${because}`,
    );
    caseReason = `${reason ?? 'Sin razón'} (${formatSpan(span)})`;
  } else if (subcommand === 'untimeout') {
    const present = requireMember(member);
    await perform(() => present.timeout(null, reason));
  } else if (subcommand === 'kick') {
    const present = requireMember(member);
    await tellUser(target, `👢 Te expulsaron de **${guild.name}**.${because}`);
    await perform(() => present.kick(reason));
  } else {
    const days = interaction.options.getInteger(DAYS_OPTION) ?? 0;
    await tellUser(target, `🔨 Te banearon de **${guild.name}**.${because}`);
    await perform(() =>
      guild.members.ban(target.id, {
        reason,
        deleteMessageSeconds: days * SECONDS_PER_DAY,
      }),
    );
  }

  const entry = recordCase({
    guildId: guild.id,
    userId: target.id,
    moderatorId: interaction.user.id,
    action: subcommand,
    reason: caseReason,
  });
  await postCaseLog(guild, entry);

  return interaction.editReply({
    embeds: [buildCaseEmbed(entry)],
    allowedMentions: { parse: [] },
  });
}

/**
 * @param member - A member, or nothing when the person is not in the server.
 * @returns The member.
 * @throws {NotFoundError} When the person is not in the server.
 */
function requireMember(member: GuildMember | undefined): GuildMember {
  if (!member)
    throw new NotFoundError('🔍 Esa persona no está en el servidor.');

  return member;
}

/**
 * Deletes the latest messages of the channel, optionally only those of one person.
 *
 * @param interaction - The command, already checked.
 * @returns The edited reply.
 */
async function purge(interaction: ChatInputCommandInteraction) {
  const guild = requireGuild(interaction);
  const channel = interaction.channel;
  if (!channel || !('bulkDelete' in channel)) {
    throw new UserError('🧹 Solo puedo limpiar canales de texto del servidor.');
  }

  const amount = interaction.options.getInteger(AMOUNT_OPTION, true);
  const author = interaction.options.getUser(USER_OPTION);

  const deleted = await perform(async () => {
    if (!author) return channel.bulkDelete(amount, true);

    const recent = await channel.messages.fetch({ limit: MAX_PURGE });
    const mine = [
      ...recent.filter(message => message.author.id === author.id).values(),
    ].slice(0, amount);
    return channel.bulkDelete(mine, true);
  });

  const entry = recordCase({
    guildId: guild.id,
    userId: author?.id ?? interaction.user.id,
    moderatorId: interaction.user.id,
    action: 'purge',
    reason: `${deleted.size} mensajes borrados en <#${channel.id}>`,
  });
  await postCaseLog(guild, entry);

  return interaction.editReply(
    `🧹 Borré ${deleted.size} mensajes. (Discord no deja borrar en bloque los de más de 14 días.)`,
  );
}
