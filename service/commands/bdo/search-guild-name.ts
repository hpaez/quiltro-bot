import { SlashCommandBuilder } from 'discord.js';
import { getBdoGuild } from '../../business-logic/black-desert-online';
import { orNothing } from '../../helper/optional';
import type { Command } from '..';
import { getSearchTerm, SEARCH_OPTION } from '../options';
import { buildGuildEmbed, buildGuildRow } from './guild-embed';
import { getTerritoryEmoji } from './territory-emoji';

/** Longest we wait for the territory emoji; the card goes without it after that. */
const TERRITORY_EMOJI_TIMEOUT_MS = 8000;

/** The site's guild search only matches the exact name, so the option says so. */
const data = new SlashCommandBuilder()
  .setName('search-guild-name')
  .setDescription(
    'Find a Black Desert Online SA guild (leader, creation date, members, territory) by name',
  )
  .addStringOption(option =>
    option
      .setName(SEARCH_OPTION)
      .setDescription('Exact name of the guild, as it appears in the game')
      .setRequired(true),
  );

/**
 * `/search-guild-name`: finds a Black Desert Online SA guild by its exact name.
 */
const execute: Command['execute'] = async interaction => {
  const guild = await getBdoGuild(getSearchTerm(interaction));
  const territoryEmoji = guild.hasTerritory
    ? await orNothing(
        getTerritoryEmoji(interaction.client, guild.occupation),
        TERRITORY_EMOJI_TIMEOUT_MS,
      )
    : undefined;

  return interaction.editReply({
    embeds: [buildGuildEmbed(guild, territoryEmoji)],
    components: [buildGuildRow(guild)],
  });
};

export { data, execute };
