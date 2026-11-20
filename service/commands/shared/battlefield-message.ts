import type { Client, InteractionEditReplyOptions } from 'discord.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import type { BattlefieldPlayerEmbedData } from '../../business-logic/types/battlefield.types';
import { getApplicationEmoji } from '../../helper/application-emoji';
import { orNothing } from '../../helper/optional';
import { buildPlayerEmbed } from '../embeds/battlefield';
import { BATTLEFIELD_BUTTON_PREFIX } from '../types/battlefield.types';
import type { BattlefieldViewButton } from '../types/battlefield.types';
import { BattlefieldView } from '../../business-logic/types/battlefield.types';
import { t } from '../../i18n/i18n';

const RANK_EMOJI_TIMEOUT_MS = 5000;
const RANK_ICON_HOSTS = ['cdn.gametools.network', 'eaassets-a.akamaihd.net'];

const VIEW_BUTTONS: readonly BattlefieldViewButton[] = [
  { view: BattlefieldView.Summary, label: 'battlefield.views.summary' },
  { view: BattlefieldView.Weapons, label: 'battlefield.views.weapons' },
  { view: BattlefieldView.Vehicles, label: 'battlefield.views.vehicles' },
  { view: BattlefieldView.Classes, label: 'battlefield.views.classes' },
];

/**
 * Builds the id of a view button, which carries everything needed to show that view again.
 *
 * @param view - View the button shows.
 * @param game - Code of the game (`bf1`).
 * @param name - EA account name of the player.
 * @returns The custom id (`battlefield:weapons:bf1:DerKows`).
 */
export const toButtonId = (
  view: BattlefieldView,
  game: string,
  name: string,
): string => `${BATTLEFIELD_BUTTON_PREFIX}${view}:${game}:${name}`;

/**
 * Builds the row of buttons that switch between the views; the one on screen is
 * highlighted and cannot be pressed.
 *
 * @param player - The player shown.
 * @param current - View on screen.
 * @returns The row.
 */
function buildViewButtons(
  player: BattlefieldPlayerEmbedData,
  current: BattlefieldView,
): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    VIEW_BUTTONS.map(({ view, label }) =>
      new ButtonBuilder()
        .setCustomId(toButtonId(view, player.gameCode, player.title))
        .setLabel(t({ id: label }))
        .setStyle(
          view === current ? ButtonStyle.Primary : ButtonStyle.Secondary,
        )
        .setDisabled(view === current),
    ),
  );
}

/**
 * Gets the emoji of the player's rank, made once from the rank icon. Only the
 * summary shows it, and it is decoration: without it a medal is used.
 *
 * @param client - The logged-in Discord client.
 * @param player - The player shown.
 * @param view - View on screen.
 * @returns The emoji, or `undefined`.
 */
function getRankEmoji(
  client: Client<true>,
  player: BattlefieldPlayerEmbedData,
  view: BattlefieldView,
): Promise<string | undefined> {
  if (
    view !== BattlefieldView.Summary ||
    !player.rankEmojiName ||
    !player.rankIcon
  ) {
    return Promise.resolve(undefined);
  }

  return orNothing(
    getApplicationEmoji({
      client,
      name: player.rankEmojiName,
      imageUrl: player.rankIcon,
      hosts: RANK_ICON_HOSTS,
    }),
    RANK_EMOJI_TIMEOUT_MS,
  );
}

/**
 * Builds the whole reply of `/battlefield stats` for one view: its embed and
 * the buttons to switch views, so the same message can be edited from one view
 * to another.
 *
 * @param client - The logged-in Discord client, to get the rank emoji.
 * @param player - The player, from the business logic.
 * @param view - What to show.
 * @returns The message, ready for `editReply`.
 */
export async function buildBattlefieldMessage(
  client: Client<true>,
  player: BattlefieldPlayerEmbedData,
  view: BattlefieldView,
): Promise<InteractionEditReplyOptions> {
  const rankEmoji = await getRankEmoji(client, player, view);

  return {
    content: '',
    embeds: [buildPlayerEmbed(player, view, rankEmoji)],
    files: [],
    attachments: [],
    components: [buildViewButtons(player, view)],
  };
}
