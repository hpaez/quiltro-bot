import { EmbedBuilder } from 'discord.js';
import type {
  DealPage,
  FreeGamePage,
} from '../../business-logic/types/feeds.types';
import type { Feed } from '../../database/types/feeds-store.types';
import type { EpicGame } from '../../integrations/types/epicgames.types';
import type { SteamDeal } from '../../integrations/types/cheapshark.types';
import type { SteamGame } from '../../integrations/types/steam.types';
import { discordTimestamp } from '../../helper/date';
import { formatNumber, formatPrice } from '../../helper/price';
import { joinOrFallback, shorten } from '../../helper/string';
import { currentApiLanguage, t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/types/i18n.types';

const COLORS = {
  epic: 0x2a2a2a,
  steam: 0x1b2838,
};
const TITLE_LENGTH = 250;
const DESCRIPTION_LENGTH = 600;
/**
 * @returns The page of the free games of Epic, in the current language.
 */
const epicStoreUrl = (): string =>
  `https://store.epicgames.com/${currentApiLanguage().regional}/free-games`;
const STEAM_SPECIALS_URL = 'https://store.steampowered.com/specials';
const EPIC_ICON_URL =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/31/Epic_Games_logo.svg/120px-Epic_Games_logo.svg.png';
const CHEAPSHARK_ICON_URL =
  'https://www.cheapshark.com/img/icons/round_114.png';
const METACRITIC_GOOD = 75;
const METACRITIC_MIXED = 50;
const REVIEW_LABELS: Record<string, [string, MessageKey]> = {
  'Overwhelmingly Positive': ['🏆', 'feeds.reviews.overwhelminglyPositive'],
  'Very Positive': ['👍', 'feeds.reviews.veryPositive'],
  'Positive': ['👍', 'feeds.reviews.positive'],
  'Mostly Positive': ['🙂', 'feeds.reviews.mostlyPositive'],
  'Mixed': ['😐', 'feeds.reviews.mixed'],
  'Mostly Negative': ['🙁', 'feeds.reviews.mostlyNegative'],
  'Negative': ['👎', 'feeds.reviews.negative'],
  'Very Negative': ['👎', 'feeds.reviews.veryNegative'],
  'Overwhelmingly Negative': ['💀', 'feeds.reviews.overwhelminglyNegative'],
};
const FIELD_LENGTH = 1024;

/**
 * @param amount - A price in US dollars.
 * @returns The price written as `US$4.99`.
 */
const dollars = (amount: number): string => `US$${amount.toFixed(2)}`;

/**
 * Writes a moment with its date and how long until (or since) it.
 *
 * @param moment - ISO date or milliseconds.
 * @returns For example `<t:..:f> (<t:..:R>)`.
 */
const untilText = (moment: number | string): string =>
  `${discordTimestamp(moment, 'f')} (${discordTimestamp(moment)})`;

/**
 * Writes a free game as a line of a list.
 *
 * @param game - A game that Epic gives away.
 * @returns The title (a link when it has a page) and until when it is free.
 */
function gameLine(game: EpicGame): string {
  const title = game.url ? `[${game.title}](${game.url})` : game.title;

  return t({
    id: 'feeds.gameLine',
    params: { title, until: untilText(game.endsAt) },
  });
}

/**
 * Builds one page of `/freegames`: a game with its synopsis, who makes it,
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
    .setAuthor({
      name: 'Epic Games Store',
      iconURL: EPIC_ICON_URL,
      url: epicStoreUrl(),
    })
    .setTitle(shorten(game.title, TITLE_LENGTH))
    .addFields(
      {
        name: t({ id: 'feeds.status' }),
        value: isFreeNow
          ? t({
              id: 'feeds.freeNowStatus',
              params: { until: untilText(game.endsAt) },
            })
          : t({
              id: 'feeds.comingSoonStatus',
              params: {
                from: untilText(game.startsAt),
                until: discordTimestamp(game.endsAt, 'f'),
              },
            }),
      },
      {
        name: t({ id: 'feeds.developer' }),
        value: game.developer ?? t({ id: 'common.notAvailable' }),
        inline: true,
      },
      {
        name: t({ id: 'feeds.publisher' }),
        value:
          game.publisher ?? game.seller ?? t({ id: 'common.notAvailable' }),
        inline: true,
      },
      {
        name: t({ id: 'feeds.normalPrice' }),
        value: game.normalPrice
          ? `~~${game.normalPrice}~~`
          : t({ id: 'common.notAvailable' }),
        inline: true,
      },
    )
    .setFooter({
      text: t({ id: 'feeds.gameFooter', params: { position, total } }),
    });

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
    .setTitle(
      t({
        id: 'feeds.announceTitle',
        params: { title: shorten(game.title, TITLE_LENGTH) },
      }),
    )
    .setDescription(
      t({ id: 'feeds.freeUntil', params: { until: untilText(game.endsAt) } }) +
        (game.normalPrice
          ? `\n${t({ id: 'feeds.normalPriceLine', params: { price: game.normalPrice } })}`
          : ''),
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
 * Writes what the Steam reviews say, in the current language.
 *
 * @param deal - The deal.
 * @returns The category of the reviews with its share and count, or `N/D`.
 */
function reviewsText(deal: SteamDeal): string {
  if (!deal.ratingText) {
    return t({ id: 'common.notAvailable' });
  }

  const known = REVIEW_LABELS[deal.ratingText];
  const [emoji, label] = known
    ? [known[0], t({ id: known[1] })]
    : ['💬', deal.ratingText];
  const detail =
    deal.ratingPercent !== undefined && deal.ratingCount !== undefined
      ? `\n${t({
          id: 'feeds.reviewsShare',
          params: {
            percent: deal.ratingPercent,
            count: formatNumber(deal.ratingCount, 0),
          },
        })}`
      : '';

  return `${emoji} **${label}**${detail}`;
}

/**
 * @param score - The score of Metacritic, when there is one.
 * @returns The score with a color like the one of Metacritic, or `N/D`.
 */
function metacriticText(score: number | undefined): string {
  if (score === undefined) {
    return t({ id: 'common.notAvailable' });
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
    name: t({ id: 'feeds.dealsAuthor', params: { price: dollars(maxPrice) } }),
    iconURL: CHEAPSHARK_ICON_URL,
    url: STEAM_SPECIALS_URL,
  });
  if (!deal) {
    return embed
      .setTitle(t({ id: 'feeds.dealsTitle' }))
      .setDescription(t({ id: 'feeds.noDeals' }));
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
      {
        name: t({ id: 'feeds.discount' }),
        value: discountText(deal, details),
      },
      {
        name: t({ id: 'feeds.developer' }),
        value: joinOrFallback(
          details?.developers,
          t({ id: 'common.notAvailable' }),
        ),
        inline: true,
      },
      {
        name: t({ id: 'feeds.publisher' }),
        value: joinOrFallback(
          details?.publishers,
          t({ id: 'common.notAvailable' }),
        ),
        inline: true,
      },
      {
        name: t({ id: 'feeds.genres' }),
        value: joinOrFallback(
          details?.genres,
          t({ id: 'common.notAvailable' }),
        ),
        inline: true,
      },
      {
        name: t({ id: 'feeds.steamReviews' }),
        value: reviewsText(deal),
        inline: true,
      },
      {
        name: 'Metacritic',
        value: metacriticText(deal.metacriticScore),
        inline: true,
      },
    )
    .setFooter({
      text: t({
        id: 'feeds.dealFooter',
        params: { position: index + 1, total },
      }),
    });

  const image = details?.headerImage ?? deal.thumbnailUrl;
  if (image) {
    embed.setImage(image);
  }

  return embed;
}

const EPIC_AUTHOR = 'Epic Games Store';

/**
 * Builds the confirmation of the announcements of the free games, with the
 * games that are free right now (they are not announced again).
 *
 * @param feed - The subscription that was just made.
 * @param currentGames - What Epic gives away right now.
 * @returns The embed ready to be sent.
 */
export function buildFreeGamesSubscribedEmbed(
  feed: Feed,
  currentGames: EpicGame[] = [],
): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(COLORS.epic)
    .setAuthor({
      name: EPIC_AUTHOR,
      iconURL: EPIC_ICON_URL,
      url: epicStoreUrl(),
    })
    .setTitle(t({ id: 'feeds.subscribedTitle' }))
    .setDescription(
      t({
        id: 'feeds.subscribedDescription',
        params: { channel: `<#${feed.channelId}>` },
      }),
    )
    .setFooter({
      text: t({ id: 'feeds.feedFooter', params: { id: feed.id } }),
    });
  if (currentGames.length > 0) {
    embed.addFields({
      name: t({ id: 'feeds.freeNow' }),
      value: currentGames.map(gameLine).join('\n').slice(0, FIELD_LENGTH),
    });
  }
  const [first] = currentGames;
  if (first?.imageUrl) {
    embed.setThumbnail(first.imageUrl);
  }

  return embed;
}

/**
 * Builds the confirmation that the free games are no longer announced.
 *
 * @param feed - The subscription that was removed.
 * @returns The embed ready to be sent.
 */
export function buildFreeGamesUnsubscribedEmbed(feed: Feed): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLORS.epic)
    .setAuthor({
      name: EPIC_AUTHOR,
      iconURL: EPIC_ICON_URL,
      url: epicStoreUrl(),
    })
    .setTitle(t({ id: 'feeds.unsubscribedTitle' }))
    .setDescription(t({ id: 'feeds.unsubscribedDescription' }))
    .setFooter({
      text: t({ id: 'feeds.feedFooter', params: { id: feed.id } }),
    });
}
