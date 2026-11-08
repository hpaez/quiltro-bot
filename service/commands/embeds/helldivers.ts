import { EmbedBuilder } from 'discord.js';
import type {
  HelldiversEmbedData,
  HelldiversFrontsEmbedData,
  HelldiversStationEmbedData,
  MajorOrderEmbedData,
} from '../../business-logic/types/helldivers.types';

const COLOR = 0xffe710;
/** Discord's limit for the description of an embed. */
const MAX_DESCRIPTION_LENGTH = 4096;
/** Discord's limit for the value of a field. */
const MAX_FIELD_LENGTH = 1024;

/**
 * Starts an embed with what every Helldivers embed shares: color, author and banner.
 *
 * @param title - Title of the embed.
 * @param image - Banner of the game, when it could be fetched.
 * @returns The embed, ready to be filled.
 */
function baseEmbed(title: string, image?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: 'Helldivers 2' })
    .setTitle(title);

  if (image) embed.setImage(image);
  return embed;
}

/**
 * Writes one Major Order as a section of the description: a heading, the
 * story as a quote, the objectives and a line with the reward and the deadline.
 *
 * @param order - The order, from the business logic.
 * @returns The section as markdown.
 */
function buildOrderSection(order: MajorOrderEmbedData): string {
  const lines = [`### ${order.isComplete ? '✅' : '📜'} ${order.title}`];

  if (order.briefing) {
    lines.push(
      order.briefing
        .split('\n')
        .map(line => `> ${line}`)
        .join('\n'),
    );
  }

  lines.push(order.objectives);

  const details = [`⏳ Termina ${order.expires}`];
  if (order.reward) details.unshift(`🎖️ ${order.reward}`);
  lines.push(details.join('  ·  '));

  return lines.join('\n');
}

/**
 * Builds the embed of `/helldivers orders`: every Major Order as a section, the
 * player count in the footer and the game banner at the bottom.
 *
 * @param status - The Major Orders, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildOrdersEmbed(status: HelldiversEmbedData): EmbedBuilder {
  return baseEmbed('Órdenes Mayores', status.image)
    .setDescription(
      status.orders.length
        ? status.orders
            .map(buildOrderSection)
            .join('\n\n')
            .slice(0, MAX_DESCRIPTION_LENGTH)
        : 'Super Tierra no ha emitido ninguna Orden Mayor por ahora.',
    )
    .setFooter({ text: `👥 ${status.players} Helldivers en combate` });
}

/** Position of every front in the ranking, from first to last. */
const RANK_MARKS = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣'];

/**
 * Builds the embed of `/helldivers campaigns`: the top fronts ranked by the
 * Helldivers fighting there, each with its enemy and progress, and the total
 * in combat in the footer.
 *
 * @param status - The fronts, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildFrontsEmbed(
  status: HelldiversFrontsEmbedData,
): EmbedBuilder {
  const embed = baseEmbed('Frentes de la guerra', status.image);

  if (!status.fronts.length) {
    return embed.setDescription('No hay ningún frente activo por ahora.');
  }

  const sections = status.fronts.map(
    (front, index) =>
      `${RANK_MARKS[index] ?? '▪️'} ${front.enemy.split(' ')[0]} **${front.name}** · ${front.sector}\n${front.progress}  ·  👥 ${front.players}`,
  );

  return embed
    .setDescription(sections.join('\n\n').slice(0, MAX_DESCRIPTION_LENGTH))
    .setFooter({ text: `👥 ${status.players} Helldivers en combate` });
}

/** How each state of a station action is shown, with what its date means. */
const ACTION_STATES = {
  active: { icon: '🟢', when: '⏳ Termina' },
  cooldown: { icon: '🔴', when: '🔄 Disponible' },
  preparing: { icon: '🟡', when: '⏳ Listo' },
} as const;

/**
 * Builds the embed of `/helldivers station`: where the Democracy Space Station
 * is, when the next vote ends and what its actions do.
 *
 * @param status - The station, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildStationEmbed(
  status: HelldiversStationEmbedData,
): EmbedBuilder {
  const embed = baseEmbed('Estación Espacial de la Democracia', status.image);

  if (!status.planet && !status.actions.length) {
    return embed.setDescription(
      'La Estación Espacial no está disponible por ahora.',
    );
  }

  const lines = [];
  if (status.planet) lines.push(`📍 Sobre **${status.planet}**`);
  if (status.electionEnds) {
    lines.push(`🗳️ La votación termina ${status.electionEnds}`);
  }

  return embed.setDescription(lines.join('\n') || null).addFields(
    status.actions.slice(0, 25).map(action => {
      const state = ACTION_STATES[action.state];
      const when = action.endsAt ? `\n${state.when} ${action.endsAt}` : '';

      return {
        name: `${state.icon} ${action.name}`,
        value: `${action.description || 'Sin descripción'}${when}`.slice(
          0,
          MAX_FIELD_LENGTH,
        ),
      };
    }),
  );
}
