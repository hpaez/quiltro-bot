import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  LeaderboardEntry,
  RankCard,
  WelcomeSettings,
} from '../../business-logic/types/community.types';
import { discordTimestamp } from '../../helper/date';
import { shorten } from '../../helper/string';
import type {
  RoleMenuOption,
  ServerProfile,
  UserProfile,
} from '../types/community.types';
import { ROLE_BUTTON_PREFIX } from '../types/community.types';

const COLOR = 0x5865f2;
const BAR_WIDTH = 12;
const ROLES_SHOWN = 15;
const BUTTON_LABEL_LENGTH = 80;

/**
 * @param card - How a member is doing.
 * @param name - Their name.
 * @param avatarUrl - Their picture.
 * @returns The embed of `/level rank`.
 */
export function buildRankEmbed(
  card: RankCard,
  name: string,
  avatarUrl: string,
): EmbedBuilder {
  const filled = Math.round((card.xpInLevel / card.xpForLevel) * BAR_WIDTH);
  const bar = '▰'.repeat(filled) + '▱'.repeat(BAR_WIDTH - filled);

  return new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name, iconURL: avatarUrl })
    .setTitle(`🏅 Nivel ${card.level} · puesto #${card.rank}`)
    .setDescription(
      `${bar}\n${card.xpInLevel} / ${card.xpForLevel} XP del nivel`,
    )
    .addFields(
      { name: 'XP total', value: String(card.xp), inline: true },
      {
        name: 'Mensajes que contaron',
        value: String(card.messages),
        inline: true,
      },
    );
}

/**
 * @param entries - The best members, the first one first.
 * @param serverName - The server.
 * @returns The embed of `/level top`.
 */
export function buildLeaderboardEmbed(
  entries: LeaderboardEntry[],
  serverName: string,
): EmbedBuilder {
  const medals = ['🥇', '🥈', '🥉'];
  const lines = entries.map(
    (entry, index) =>
      `${medals[index] ?? `\`${index + 1}.\``} <@${entry.userId}> · nivel ${entry.level} · ${entry.xp} XP`,
  );

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🏆 Ranking de ${serverName}`)
    .setDescription(lines.join('\n') || '_Nadie tiene XP todavía._');
}

/**
 * @param title - Title of the menu.
 * @param description - What it says, if the creator wrote something.
 * @param roles - The roles it gives, in the order of the buttons (up to five).
 * @returns The message of the menu: one button for each role.
 */
export function buildRoleMenuMessage(
  title: string,
  description: string | null,
  roles: RoleMenuOption[],
) {
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    roles.map(role =>
      new ButtonBuilder()
        .setCustomId(`${ROLE_BUTTON_PREFIX}${role.id}`)
        .setLabel(shorten(role.name, BUTTON_LABEL_LENGTH))
        .setStyle(ButtonStyle.Secondary),
    ),
  );

  return {
    embeds: [
      new EmbedBuilder()
        .setColor(COLOR)
        .setTitle(title)
        .setDescription(
          description ??
            'Pulsa un botón para ponerte el rol, y otra vez para quitártelo.',
        ),
    ],
    components: [row],
  };
}

/**
 * @param settings - How the server welcomes new members.
 * @param intentOn - Whether the bot receives the join of members.
 * @returns The embed of `/welcome show`.
 */
export function buildWelcomeEmbed(
  settings: WelcomeSettings,
  intentOn: boolean,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('👋 Bienvenida')
    .addFields(
      {
        name: 'Canal',
        value: settings.channelId ? `<#${settings.channelId}>` : '_sin canal_',
        inline: true,
      },
      {
        name: 'Rol automático',
        value: settings.roleId ? `<@&${settings.roleId}>` : '_ninguno_',
        inline: true,
      },
      { name: 'Mensaje', value: settings.message },
    );
  if (!intentOn) {
    embed.setFooter({
      text: '⚠️ Aún no recibo a los miembros nuevos: falta GUILD_MEMBERS_INTENT=true y el intent en el Developer Portal.',
    });
  }

  return embed;
}

/**
 * @param profile - Who it is about.
 * @returns The embed of `/userinfo`.
 */
export function buildUserInfoEmbed(profile: UserProfile): EmbedBuilder {
  const roles = profile.roles.slice(0, ROLES_SHOWN);
  const more = profile.roles.length - roles.length;

  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`${profile.isBot ? '🤖' : '👤'} ${profile.displayName}`)
    .setThumbnail(profile.avatarUrl)
    .addFields(
      {
        name: 'Usuario',
        value: `${profile.username}\n\`${profile.id}\``,
        inline: true,
      },
      {
        name: 'Cuenta creada',
        value: discordTimestamp(profile.createdAt, 'd'),
        inline: true,
      },
    );
  if (profile.nickname) {
    embed.addFields({ name: 'Apodo', value: profile.nickname, inline: true });
  }
  if (profile.joinedAt !== undefined) {
    embed.addFields({
      name: 'Se unió al servidor',
      value: discordTimestamp(profile.joinedAt, 'd'),
      inline: true,
    });
  }
  if (roles.length > 0) {
    embed.addFields({
      name: `Roles (${profile.roles.length})`,
      value: roles.join(' ') + (more > 0 ? ` y ${more} más` : ''),
    });
  }

  return embed;
}

/**
 * @param profile - The server.
 * @returns The embed of `/serverinfo`.
 */
export function buildServerInfoEmbed(profile: ServerProfile): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🏠 ${profile.name}`)
    .addFields(
      { name: 'Dueño', value: `<@${profile.ownerId}>`, inline: true },
      {
        name: 'Creado',
        value: discordTimestamp(profile.createdAt, 'd'),
        inline: true,
      },
      { name: 'Miembros', value: String(profile.members), inline: true },
      {
        name: 'Canales',
        value: `💬 ${profile.textChannels} · 🔊 ${profile.voiceChannels}`,
        inline: true,
      },
      { name: 'Roles', value: String(profile.roles), inline: true },
      {
        name: 'Mejoras',
        value: `Nivel ${profile.boostTier} (${profile.boosts})`,
        inline: true,
      },
    )
    .setFooter({ text: `ID ${profile.id}` });
  if (profile.iconUrl) {
    embed.setThumbnail(profile.iconUrl);
  }
  if (profile.description) {
    embed.setDescription(profile.description);
  }

  return embed;
}

/**
 * @param name - Whose picture it is.
 * @param url - The picture, in its biggest size.
 * @returns The embed of `/avatar`.
 */
export const buildAvatarEmbed = (name: string, url: string): EmbedBuilder =>
  new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`🖼️ Avatar de ${name}`)
    .setImage(url);
