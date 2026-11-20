import { EmbedBuilder } from 'discord.js';
import type {
  BattlefieldBanEmbedData,
  BattlefieldEmbedBase,
  BattlefieldPlatoonEmbedData,
  BattlefieldPlayerEmbedData,
  BattlefieldServersEmbedData,
  BattlefieldStatusEmbedData,
} from '../../business-logic/types/battlefield.types';
import { BattlefieldView } from '../../business-logic/types/battlefield.types';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/types/i18n.types';

const VIEW_IMAGES: Readonly<
  Record<
    Exclude<BattlefieldView, 'summary'>,
    (player: BattlefieldPlayerEmbedData) => string | undefined
  >
> = {
  weapons: player => player.weaponImage,
  vehicles: player => player.vehicleImage,
  classes: player => player.classImage,
};

const VIEW_TITLES: Readonly<
  Record<Exclude<BattlefieldView, 'summary'>, MessageKey>
> = {
  weapons: 'battlefield.views.topWeapons',
  vehicles: 'battlefield.views.topVehicles',
  classes: 'battlefield.views.classes',
};

/**
 * Starts an embed with what every Battlefield embed shares: color, game, title,
 * link, small picture and source.
 *
 * @param data - What the embed is about, from the business logic.
 * @returns The embed, ready to be filled.
 */
function baseEmbed(data: BattlefieldEmbedBase): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(data.color)
    .setAuthor({ name: data.game, iconURL: data.gameIcon })
    .setTitle(data.title)
    .setFooter({ text: t({ id: 'battlefield.footer' }) });

  if (data.website) {
    embed.setURL(data.website);
  }
  if (data.thumbnail) {
    embed.setThumbnail(data.thumbnail);
  }
  return embed;
}

/**
 * Builds the embed of the view the user chose for a Battlefield player. The
 * summary has the rank as headline and the stats as small fields; the lists
 * show the best weapon, vehicle or class as thumbnail. The banner of the game
 * is the big image of every view.
 *
 * @param player - The player, from the business logic.
 * @param view - What to show.
 * @param rankEmoji - Emoji with the rank icon; a medal is used when there is none.
 * @returns The embed ready to be sent.
 */
export function buildPlayerEmbed(
  player: BattlefieldPlayerEmbedData,
  view: BattlefieldView,
  rankEmoji = '🎖️',
): EmbedBuilder {
  const embed = baseEmbed(player);
  if (player.banner) {
    embed.setImage(player.banner);
  }

  if (view !== BattlefieldView.Summary) {
    const thumbnail = VIEW_IMAGES[view](player);
    if (thumbnail) {
      embed.setThumbnail(thumbnail);
    }
    return embed.setDescription(
      `### ${t({ id: VIEW_TITLES[view] })}\n${player[view]}`,
    );
  }

  const headline = [`### ${rankEmoji} ${player.rank ?? player.game}`];
  if (player.platoon) {
    headline.push(
      t({ id: 'battlefield.platoon', params: { platoon: player.platoon } }),
    );
  }

  embed
    .setDescription(headline.join('\n'))
    .addFields(player.stats.map(stat => ({ ...stat, inline: true })));
  if (player.progress) {
    embed.addFields({
      name: t({ id: 'battlefield.progressTitle' }),
      value: player.progress,
    });
  }
  return embed;
}

/**
 * Builds the embed with the servers that matched, with the map of the busiest one.
 *
 * @param servers - The servers, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildServersEmbed(
  servers: BattlefieldServersEmbedData,
): EmbedBuilder {
  const embed = baseEmbed(servers).setDescription(servers.description);
  if (servers.image) {
    embed.setImage(servers.image);
  }
  return embed;
}

/**
 * Builds the embed with the players online, of one game (with its banner) or of every game.
 *
 * @param status - The status, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildStatusEmbed(
  status: BattlefieldStatusEmbedData,
): EmbedBuilder {
  const embed = baseEmbed(status)
    .setDescription(status.description)
    .addFields(status.fields.map(field => ({ ...field, inline: true })));
  if (status.banner) {
    embed.setImage(status.banner);
  }
  return embed;
}

/**
 * Builds the embed of a platoon: description, size, members and similar platoons.
 *
 * @param platoon - The platoon, from the business logic.
 * @returns The embed ready to be sent.
 */
export const buildPlatoonEmbed = (
  platoon: BattlefieldPlatoonEmbedData,
): EmbedBuilder =>
  baseEmbed(platoon)
    .setDescription(platoon.description)
    .addFields(platoon.fields);

/**
 * Builds the embed with the BFBan verdict of a player.
 *
 * @param ban - The verdict, from the business logic.
 * @returns The embed ready to be sent.
 */
export const buildBanEmbed = (ban: BattlefieldBanEmbedData): EmbedBuilder =>
  baseEmbed(ban).setDescription(ban.description);
