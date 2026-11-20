import type { ChatInputCommandInteraction, Client } from 'discord.js';
import { SlashCommandBuilder } from 'discord.js';
import { getCs2Profile } from '../business-logic/cs2';
import type { Cs2Link } from '../business-logic/types/cs2.types';
import { Cs2Site, Cs2Source } from '../business-logic/types/cs2.types';
import { getApplicationEmoji } from '../helper/application-emoji';
import { orNothing } from '../helper/optional';
import { buildCs2Embed } from './embeds/cs2';
import type { SiteIcon } from './types/cs2.types';
import type { LinkButton } from './types/link-row.types';
import { buildLinkRow } from './shared/link-row';

const SOURCE_OPTION = 'source';
const PLAYER_OPTION = 'player';
const SITE_EMOJI_TIMEOUT_MS = 5_000;
const SITE_ICON_HOSTS = ['google.com', 'gstatic.com'];

const SITE_ICONS: Record<Cs2Site, SiteIcon> = {
  [Cs2Site.Faceit]: {
    name: 'site_faceit',
    url: 'https://www.google.com/s2/favicons?domain=faceit.com&sz=128',
  },
  [Cs2Site.Leetify]: {
    name: 'site_leetify',
    url: 'https://www.google.com/s2/favicons?domain=leetify.com&sz=128',
  },
};

/**
 * Puts the icon of its website on a button, or keeps its plain emoji when the
 * icon cannot be made in time.
 *
 * @param client - The logged-in Discord client, owner of the emojis.
 * @param link - The button.
 * @returns The button, ready for the row.
 */
async function withSiteIcon(
  client: Client<true>,
  { site, emoji, label, url }: Cs2Link,
): Promise<LinkButton> {
  const icon = SITE_ICONS[site];
  const siteEmoji = await orNothing(
    getApplicationEmoji({
      client,
      name: icon.name,
      imageUrl: icon.url,
      hosts: SITE_ICON_HOSTS,
    }),
    SITE_EMOJI_TIMEOUT_MS,
  );
  return { label, url, emoji: siteEmoji ?? emoji };
}

export const data = new SlashCommandBuilder()
  .setName('cs2')
  .setDescription(
    'Show the Premier rating (Leetify) or FACEIT level and stats of a CS2 player',
  )
  .addStringOption(option =>
    option
      .setName(SOURCE_OPTION)
      .setDescription('Where to read the player from')
      .setRequired(true)
      .addChoices(
        { name: 'Premier', value: Cs2Source.Premier },
        { name: 'FACEIT', value: Cs2Source.Faceit },
      ),
  )
  .addStringOption(option =>
    option
      .setName(PLAYER_OPTION)
      .setDescription(
        'Steam profile link, custom name or SteamID64 (or FACEIT nickname)',
      )
      .setRequired(true),
  );

/**
 * Shows the player the user asked for.
 *
 * @param interaction - The interaction triggering the command (already deferred).
 * @returns The edited reply with the embed and the buttons.
 */
export async function execute(interaction: ChatInputCommandInteraction) {
  const source =
    interaction.options.getString(SOURCE_OPTION, true) ===
    String(Cs2Source.Faceit)
      ? Cs2Source.Faceit
      : Cs2Source.Premier;
  const profile = await getCs2Profile(
    source,
    interaction.options.getString(PLAYER_OPTION, true),
  );

  const links = await Promise.all(
    profile.links.map(link => withSiteIcon(interaction.client, link)),
  );

  return interaction.editReply({
    embeds: [buildCs2Embed(profile)],
    components: [buildLinkRow(...links)],
  });
}
