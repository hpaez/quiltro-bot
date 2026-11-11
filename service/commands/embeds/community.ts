import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  EventSummary,
  LeaderboardEntry,
  RankCard,
  WelcomeSettings,
} from '../../business-logic/types/community.types';
import type { Reminder } from '../../database/types/community-store.types';
import { discordTimestamp } from '../../helper/date';
import { shorten } from '../../helper/string';
import type { ServerProfile, UserProfile } from '../types/community.types';
import {
  RSVP_BUTTON_PREFIX,
  ROLE_BUTTON_PREFIX,
} from '../types/community.types';

const COLOR = 0x5865f2;
const BAR_WIDTH = 12;
const NAMES_SHOWN = 25;
const ROLES_SHOWN = 15;
const BUTTON_LABEL_LENGTH = 80;

/**
 * @param ids - Ids of users.
 * @returns Their mentions (which an embed shows without notifying anyone), or a dash.
 */
function mentions(ids: string[]): string {
  if (ids.length === 0) {
    return '—';
  }

  const shown = ids.slice(0, NAMES_SHOWN).map(id => `<@${id}>`);
  const more = ids.length - shown.length;
  return more > 0 ? `${shown.join(' ')} y ${more} más` : shown.join(' ');
}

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
 * @param reminders - The reminders of a user.
 * @returns The embed of `/remind list`.
 */
export function buildReminderListEmbed(reminders: Reminder[]): EmbedBuilder {
  const lines = reminders.map(
    reminder =>
      `\`#${reminder.id}\` ${discordTimestamp(reminder.dueAt, 'R')} · ${shorten(reminder.text, 80)}`,
  );

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('⏰ Tus recordatorios')
    .setDescription(
      lines.join('\n') ||
        '_No tienes recordatorios. Crea uno con `/remind set`._',
    )
    .setFooter({ text: 'Cancela uno con /remind cancel' });
}

/**
 * @param summary - An event and its answers.
 * @returns The embed that shows the event.
 */
export function buildEventEmbed(summary: EventSummary): EmbedBuilder {
  const { event, yes, maybe, no } = summary;
  const going =
    event.capacity === null
      ? `${yes.length}`
      : `${yes.length}/${event.capacity}`;

  const embed = new EmbedBuilder()
    .setColor(event.cancelled ? 0x808080 : COLOR)
    .setTitle(`${event.cancelled ? '🚫 CANCELADO · ' : '📅 '}${event.title}`)
    .addFields(
      {
        name: 'Cuándo',
        value: `${discordTimestamp(event.startsAt, 'f')} (${discordTimestamp(event.startsAt, 'R')})`,
      },
      { name: `✅ Van (${going})`, value: mentions(yes), inline: true },
      {
        name: `❔ Tal vez (${maybe.length})`,
        value: mentions(maybe),
        inline: true,
      },
      { name: `❌ No van (${no.length})`, value: mentions(no), inline: true },
    )
    .setFooter({ text: `Evento #${event.id}` });
  if (event.description) {
    embed.setDescription(event.description);
  }

  return embed;
}

/**
 * @param eventId - The event.
 * @param disabled - Whether the buttons cannot be pressed (a cancelled event).
 * @returns The three buttons that answer an event.
 */
export function buildEventButtons(
  eventId: number,
  disabled = false,
): ActionRowBuilder<ButtonBuilder> {
  /**
   * @param answer - What the button answers (`yes`, `maybe`, `no`).
   * @param label - Text of the button.
   * @param style - Color of the button.
   * @returns The button of that answer to the event.
   */
  const button = (answer: string, label: string, style: ButtonStyle) =>
    new ButtonBuilder()
      .setCustomId(`${RSVP_BUTTON_PREFIX}${eventId}:${answer}`)
      .setLabel(label)
      .setStyle(style)
      .setDisabled(disabled);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    button('yes', '✅ Voy', ButtonStyle.Success),
    button('maybe', '❔ Tal vez', ButtonStyle.Secondary),
    button('no', '❌ No voy', ButtonStyle.Danger),
  );
}

/**
 * @param summary - An event and its answers.
 * @returns The message of the event, with its buttons.
 */
export const buildEventMessage = (summary: EventSummary) => ({
  embeds: [buildEventEmbed(summary)],
  components: [buildEventButtons(summary.event.id, summary.event.cancelled)],
});

/**
 * @param summaries - The events that have not started.
 * @returns The embed of `/event list`.
 */
export function buildEventListEmbed(summaries: EventSummary[]): EmbedBuilder {
  const lines = summaries.map(
    ({ event, yes }) =>
      `\`#${event.id}\` **${shorten(event.title, 60)}** · ${discordTimestamp(event.startsAt, 'f')} · ✅ ${yes.length}`,
  );

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('📅 Próximos eventos')
    .setDescription(lines.join('\n') || '_No hay eventos agendados._');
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
  roles: { id: string; name: string }[],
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
