import { EmbedBuilder } from 'discord.js';
import type {
  BossSpawn,
  DealPage,
  FreeGamePage,
} from '../../business-logic/types/feeds.types';
import type { Feed } from '../../database/types/feeds-store.types';
import type {
  EpicFreeGames,
  EpicGame,
} from '../../integrations/types/epicgames.types';
import type { SteamDeal } from '../../integrations/types/cheapshark.types';
import type { SteamGame } from '../../integrations/types/steam.types';
import type { TwitchStream } from '../../integrations/types/twitch.types';
import { discordTimestamp } from '../../helper/date';
import { formatNumber, formatPrice } from '../../helper/price';
import { joinOrFallback, shorten } from '../../helper/string';

const COLORS = {
  epic: 0x2a2a2a,
  steam: 0x1b2838,
  twitch: 0x9146ff,
  boss: 0xc0392b,
  list: 0x5865f2,
};
const TITLE_LENGTH = 250;
const DESCRIPTION_LENGTH = 600;
const NOT_AVAILABLE = 'N/D';
const EPIC_STORE_URL = 'https://store.epicgames.com/es-ES/free-games';
const STEAM_SPECIALS_URL = 'https://store.steampowered.com/specials';
const METACRITIC_GOOD = 75;
const METACRITIC_MIXED = 50;
const REVIEW_LABELS: Record<string, [string, string]> = {
  'Overwhelmingly Positive': ['🏆', 'Extremadamente positivas'],
  'Very Positive': ['👍', 'Muy positivas'],
  'Positive': ['👍', 'Positivas'],
  'Mostly Positive': ['🙂', 'Mayormente positivas'],
  'Mixed': ['😐', 'Variadas'],
  'Mostly Negative': ['🙁', 'Mayormente negativas'],
  'Negative': ['👎', 'Negativas'],
  'Very Negative': ['👎', 'Muy negativas'],
  'Overwhelmingly Negative': ['💀', 'Extremadamente negativas'],
};
const KIND_NAMES = {
  youtube: '📺 YouTube',
  twitch: '🟣 Twitch',
  freegames: '🎁 Juegos gratis',
} as const;

/**
 * @param amount - A price in US dollars.
 * @returns The price written as `US$4.99`.
 */
const dollars = (amount: number): string => `US$${amount.toFixed(2)}`;

/**
 * Writes a game as a line of a list.
 *
 * @param game - A game that Epic gives away.
 * @param label - Whether to say when it ends or when it starts.
 * @returns The title (a link when it has a page) and the date.
 */
function gameLine(game: EpicGame, label: 'ends' | 'starts'): string {
  const title = game.url ? `[${game.title}](${game.url})` : game.title;
  const when =
    label === 'ends'
      ? `gratis hasta ${discordTimestamp(game.endsAt, 'f')} (${discordTimestamp(game.endsAt)})`
      : `gratis desde ${discordTimestamp(game.startsAt, 'f')} (${discordTimestamp(game.startsAt)})`;

  return `• **${title}** — ${when}`;
}

/**
 * @param games - What Epic gives away now and soon.
 * @returns The embed of `/freegames now`.
 */
export function buildFreeGamesEmbed(games: EpicFreeGames): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS.epic)
    .setTitle('🎁 Juegos gratis en Epic Games')
    .setDescription(
      games.now.length > 0
        ? games.now.map(game => gameLine(game, 'ends')).join('\n')
        : 'Ahora no hay juegos gratis.',
    );
  const [first] = games.now;
  if (first?.imageUrl) {
    embed.setThumbnail(first.imageUrl);
  }
  if (games.upcoming.length > 0) {
    embed.addFields({
      name: 'Próximamente',
      value: games.upcoming
        .map(game => gameLine(game, 'starts'))
        .join('\n')
        .slice(0, 1024),
    });
  }

  return embed;
}

/**
 * Builds one page of `/freegames now`: a game with its synopsis, who makes it,
 * whether it is free already and until when, and its picture.
 *
 * @param page - The game and whether it is free now.
 * @param position - Which page it is, from 1.
 * @param total - How many pages there are.
 * @returns The embed of the page.
 */
export function buildFreeGamePageEmbed(
  { game, isFreeNow }: FreeGamePage,
  position: number,
  total: number,
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS.epic)
    .setAuthor({ name: 'Epic Games Store', url: EPIC_STORE_URL })
    .setTitle(shorten(game.title, TITLE_LENGTH))
    .addFields(
      {
        name: 'Estado',
        value: isFreeNow
          ? `🟢 **Gratis ahora**\nHasta ${discordTimestamp(game.endsAt, 'f')} (${discordTimestamp(game.endsAt)})`
          : `🕒 **Próximamente**\nDesde ${discordTimestamp(game.startsAt, 'f')} (${discordTimestamp(game.startsAt)})\nHasta ${discordTimestamp(game.endsAt, 'f')}`,
      },
      {
        name: 'Desarrollador',
        value: game.developer ?? NOT_AVAILABLE,
        inline: true,
      },
      {
        name: 'Distribuidor',
        value: game.publisher ?? game.seller ?? NOT_AVAILABLE,
        inline: true,
      },
      {
        name: 'Precio normal',
        value: game.normalPrice ? `~~${game.normalPrice}~~` : NOT_AVAILABLE,
        inline: true,
      },
    )
    .setFooter({ text: `Juego ${position} de ${total} · Datos de Epic Games` });

  if (game.description) {
    embed.setDescription(shorten(game.description, DESCRIPTION_LENGTH));
  }
  if (game.url) {
    embed.setURL(game.url);
  }
  if (game.imageUrl) {
    embed.setImage(game.imageUrl);
  }

  return embed;
}

/**
 * @param game - A game that Epic started to give away.
 * @returns The embed that announces it.
 */
export function buildFreeGameEmbed(game: EpicGame): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS.epic)
    .setTitle(`🎁 Gratis en Epic: ${shorten(game.title, TITLE_LENGTH)}`)
    .setDescription(
      `Gratis hasta ${discordTimestamp(game.endsAt, 'f')} (${discordTimestamp(game.endsAt)})` +
        (game.normalPrice ? `\nPrecio normal: ~~${game.normalPrice}~~` : ''),
    );
  if (game.url) {
    embed.setURL(game.url);
  }
  if (game.imageUrl) {
    embed.setImage(game.imageUrl);
  }
  if (game.seller) {
    embed.setFooter({ text: game.seller });
  }

  return embed;
}

/**
 * Writes the discount of a deal: in Chilean pesos when the Steam store of Chile has the
 * price, otherwise in dollars as CheapShark tells it.
 *
 * @param deal - The deal.
 * @param details - The game in the Steam store of Chile, when Steam told.
 * @returns The old price struck through, the new one and the discount.
 */
function discountText(deal: SteamDeal, details: SteamGame | undefined): string {
  if (details && details.final > 0 && details.discount > 0) {
    return (
      `~~${formatPrice(details.initial / 100)}~~ → **${formatPrice(details.final / 100)}** ` +
      `(-${details.discount}%)`
    );
  }

  return `~~${dollars(deal.normalPrice)}~~ → **${dollars(deal.salePrice)}** (-${deal.savings}%)`;
}

/**
 * Writes what the Steam reviews say, in Spanish.
 *
 * @param deal - The deal.
 * @returns The category of the reviews with its share and count, or `N/D`.
 */
function reviewsText(deal: SteamDeal): string {
  if (!deal.ratingText) {
    return NOT_AVAILABLE;
  }

  const [emoji, label] = REVIEW_LABELS[deal.ratingText] ?? [
    '💬',
    deal.ratingText,
  ];
  const detail =
    deal.ratingPercent !== undefined && deal.ratingCount !== undefined
      ? `\n${deal.ratingPercent}% de ${formatNumber(deal.ratingCount, 0)} reseñas`
      : '';

  return `${emoji} **${label}**${detail}`;
}

/**
 * @param score - The score of Metacritic, when there is one.
 * @returns The score with a color like the one of Metacritic, or `N/D`.
 */
function metacriticText(score: number | undefined): string {
  if (score === undefined) {
    return NOT_AVAILABLE;
  }
  if (score >= METACRITIC_GOOD) {
    return `🟩 **${score}**/100`;
  }
  if (score >= METACRITIC_MIXED) {
    return `🟨 **${score}**/100`;
  }

  return `🟥 **${score}**/100`;
}

/**
 * Builds one page of `/deals`: a game on sale with its synopsis, discount, who makes it,
 * its reviews, its score in Metacritic and its picture.
 *
 * @param page - The deal and its details.
 * @returns The embed of the page.
 */
export function buildDealPageEmbed({
  maxPrice,
  index,
  total,
  deal,
  details,
}: DealPage): EmbedBuilder {
  const embed = new EmbedBuilder().setColor(COLORS.steam).setAuthor({
    name: `Ofertas de Steam hasta ${dollars(maxPrice)}`,
    url: STEAM_SPECIALS_URL,
  });
  if (!deal) {
    return embed
      .setTitle('🏷️ Ofertas de Steam')
      .setDescription('No encontré ofertas con ese precio.');
  }

  embed
    .setTitle(shorten(details?.name ?? deal.title, TITLE_LENGTH))
    .setURL(deal.url)
    .setDescription(
      details?.description
        ? shorten(details.description, DESCRIPTION_LENGTH)
        : null,
    )
    .addFields(
      { name: 'Descuento', value: discountText(deal, details) },
      {
        name: 'Desarrollador',
        value: joinOrFallback(details?.developers, NOT_AVAILABLE),
        inline: true,
      },
      {
        name: 'Distribuidor',
        value: joinOrFallback(details?.publishers, NOT_AVAILABLE),
        inline: true,
      },
      {
        name: 'Géneros',
        value: joinOrFallback(details?.genres, NOT_AVAILABLE),
        inline: true,
      },
      { name: 'Reseñas de Steam', value: reviewsText(deal), inline: true },
      {
        name: 'Metacritic',
        value: metacriticText(deal.metacriticScore),
        inline: true,
      },
    )
    .setFooter({
      text: `Oferta ${index + 1} de ${total} · Datos de Steam y CheapShark`,
    });

  const image = details?.headerImage ?? deal.thumbnailUrl;
  if (image) {
    embed.setImage(image);
  }

  return embed;
}

/**
 * @param stream - A stream that just started.
 * @returns The embed that announces it.
 */
export function buildStreamEmbed(stream: TwitchStream): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS.twitch)
    .setTitle(`🔴 ${stream.displayName} está en vivo`)
    .setURL(`https://www.twitch.tv/${stream.login}`)
    .setDescription(shorten(stream.title, TITLE_LENGTH) || null)
    .setTimestamp(stream.startedAt);
  if (stream.game) {
    embed.addFields({ name: 'Jugando', value: stream.game });
  }
  if (stream.thumbnailUrl) {
    embed.setImage(stream.thumbnailUrl);
  }

  return embed;
}

/**
 * @param spawns - The next moments in which bosses appear.
 * @param timeZone - The zone of the schedule.
 * @returns The embed of `/bdotimer next`.
 */
export function buildBossEmbed(
  spawns: BossSpawn[],
  timeZone: string,
): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLORS.boss)
    .setTitle('🐉 Próximos jefes de mundo')
    .setDescription(
      spawns.length > 0
        ? spawns
            .map(
              spawn =>
                `${discordTimestamp(spawn.at, 'f')} (${discordTimestamp(spawn.at)}) — **${spawn.bosses.join(', ')}**`,
            )
            .join('\n')
        : 'No hay jefes en el horario cargado.',
    )
    .setFooter({ text: `Horario cargado por el dueño del bot (${timeZone})` });
}

/**
 * @param spawn - The moment that is about to come.
 * @returns The text of the alert.
 */
export const bossAlertText = (spawn: BossSpawn): string =>
  `🐉 Aparecen ${discordTimestamp(spawn.at)}: **${spawn.bosses.join(', ')}**`;

/**
 * @param feeds - What the server follows.
 * @returns The embed of `/notify list`.
 */
export function buildFeedListEmbed(feeds: Feed[]): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLORS.list)
    .setTitle('🔔 Avisos del servidor')
    .setDescription(
      feeds.length > 0
        ? feeds
            .map(
              feed =>
                `**#${feed.id}** ${KIND_NAMES[feed.kind]} · ${feed.label} → <#${feed.channelId}>`,
            )
            .join('\n')
        : 'No sigo nada todavía. Usa /notify youtube, /notify twitch o /freegames subscribe.',
    );
}
