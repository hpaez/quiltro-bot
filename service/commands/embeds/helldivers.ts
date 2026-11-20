import { EmbedBuilder } from 'discord.js';
import type {
  HelldiversEmbedData,
  HelldiversFrontsEmbedData,
  HelldiversStationEmbedData,
  MajorOrderEmbedData,
} from '../../business-logic/types/helldivers.types';
import { t } from '../../i18n/i18n';

const COLOR = 0xffe710;
const MAX_DESCRIPTION_LENGTH = 4096;
const MAX_FIELD_LENGTH = 1024;

/**
 * Starts an embed with what every Helldivers embed shares: color, author, banner and
 * where its data comes from.
 *
 * @param title - Title of the embed.
 * @param image - Banner of the game, when it could be fetched.
 * @param note - A line to show above the sources in the footer (optional).
 * @returns The embed, ready to be filled.
 */
function baseEmbed(title: string, image?: string, note?: string): EmbedBuilder {
  const source = t({
    id: 'common.dataFrom',
    params: { source: 'helldivers2.dev' },
  });
  const sources = note ? `${note} · ${source}` : source;
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: 'Helldivers 2' })
    .setTitle(title)
    .setFooter({ text: sources });

  if (image) {
    embed.setImage(image);
  }

  return embed;
}

/**
 * @param players - How many Helldivers are playing, already formatted.
 * @returns The line of the footer with the players.
 */
const playersLine = (players: string): string =>
  t({ id: 'helldivers.playersInCombat', params: { players } });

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

  const details = [
    t({ id: 'helldivers.ends', params: { time: order.expires } }),
  ];
  if (order.reward) {
    details.unshift(`🎖️ ${order.reward}`);
  }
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
  return baseEmbed(
    t({ id: 'helldivers.ordersTitle' }),
    status.image,
    playersLine(status.players),
  ).setDescription(
    status.orders.length
      ? status.orders
          .map(buildOrderSection)
          .join('\n\n')
          .slice(0, MAX_DESCRIPTION_LENGTH)
      : t({ id: 'helldivers.noOrders' }),
  );
}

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
  const embed = baseEmbed(
    t({ id: 'helldivers.frontsTitle' }),
    status.image,
    status.fronts.length ? playersLine(status.players) : undefined,
  );

  if (!status.fronts.length) {
    return embed.setDescription(t({ id: 'helldivers.noFronts' }));
  }

  const sections = status.fronts.map(
    (front, index) =>
      `${RANK_MARKS[index] ?? '▪️'} ${front.enemy.split(' ')[0]} **${front.name}** · ${front.sector}\n${front.progress}  ·  👥 ${front.players}`,
  );

  return embed.setDescription(
    sections.join('\n\n').slice(0, MAX_DESCRIPTION_LENGTH),
  );
}

const ACTION_STATES = {
  active: { icon: '🟢', when: 'helldivers.actionStates.active' },
  cooldown: { icon: '🔴', when: 'helldivers.actionStates.cooldown' },
  preparing: { icon: '🟡', when: 'helldivers.actionStates.preparing' },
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
  const embed = baseEmbed(t({ id: 'helldivers.stationTitle' }), status.image);

  if (!status.planet && !status.actions.length) {
    return embed.setDescription(t({ id: 'helldivers.noStation' }));
  }

  const lines = [];
  if (status.planet) {
    lines.push(
      t({ id: 'helldivers.stationOver', params: { planet: status.planet } }),
    );
  }
  if (status.electionEnds) {
    lines.push(
      t({
        id: 'helldivers.electionEnds',
        params: { time: status.electionEnds },
      }),
    );
  }

  return embed.setDescription(lines.join('\n') || null).addFields(
    status.actions.slice(0, 25).map(action => {
      const state = ACTION_STATES[action.state];
      const when = action.endsAt
        ? `\n${t({ id: state.when })} ${action.endsAt}`
        : '';

      return {
        name: `${state.icon} ${action.name}`,
        value:
          `${action.description || t({ id: 'steam.noDescription' })}${when}`.slice(
            0,
            MAX_FIELD_LENGTH,
          ),
      };
    }),
  );
}
