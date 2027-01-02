import type { AutocompleteInteraction } from 'discord.js';
import { assertMayListen } from '../business-logic/music';
import {
  listPlaylists,
  loadPlaylist,
  playlistNames,
  removePlaylist,
  saveQueueAsPlaylist,
  showPlaylist,
} from '../business-logic/music-extras';
import {
  buildLoadedPlaylistEmbed,
  buildPlaylistEmbed,
  buildPlaylistListEmbed,
  savedPlaylistText,
} from './embeds/music';
import type { MusicSubcommand } from './types/music.types';
import { defineMusicCommand } from './shared/music-command';
import { t } from '../i18n/i18n';

const NAME_OPTION = 'name';

/**
 * @param description - What the name is for.
 * @param suggest - Whether to suggest the playlists the user already has.
 * @returns The function that adds the `name` option.
 */
const nameOption =
  (description: string, suggest: boolean): MusicSubcommand['options'] =>
  builder =>
    builder.addStringOption(option =>
      option
        .setName(NAME_OPTION)
        .setDescription(description)
        .setRequired(true)
        .setAutocomplete(suggest),
    );

const save: MusicSubcommand = {
  name: 'save',
  description: 'Save what plays now and the queue as a playlist of yours',
  options: nameOption(
    'Name of the playlist (it replaces one with the same name)',
    true,
  ),
  run: (context, interaction) => {
    assertMayListen(context);
    return Promise.resolve(
      savedPlaylistText(
        saveQueueAsPlaylist(
          context,
          interaction.options.getString(NAME_OPTION, true),
        ),
      ),
    );
  },
};

const load: MusicSubcommand = {
  name: 'load',
  description: 'Play one of your saved playlists',
  options: nameOption('Name of the playlist', true),
  run: async (context, interaction) => ({
    embeds: [
      buildLoadedPlaylistEmbed(
        await loadPlaylist(
          context,
          interaction.options.getString(NAME_OPTION, true),
        ),
      ),
    ],
  }),
};

const list: MusicSubcommand = {
  name: 'list',
  description: 'List your saved playlists',
  run: context =>
    Promise.resolve({
      embeds: [buildPlaylistListEmbed(listPlaylists(context.userId))],
    }),
};

const show: MusicSubcommand = {
  name: 'show',
  description: 'Show the songs of one of your playlists',
  options: nameOption('Name of the playlist', true),
  run: (context, interaction) =>
    Promise.resolve({
      embeds: [
        buildPlaylistEmbed(
          showPlaylist(
            context.userId,
            interaction.options.getString(NAME_OPTION, true),
          ),
        ),
      ],
    }),
};

const remove: MusicSubcommand = {
  name: 'delete',
  description: 'Delete one of your playlists',
  options: nameOption('Name of the playlist', true),
  run: (context, interaction) =>
    Promise.resolve(
      t({
        id: 'playlist.deleted',
        params: {
          name: removePlaylist(
            context.userId,
            interaction.options.getString(NAME_OPTION, true),
          ),
        },
      }),
    ),
};

export const { data, execute } = defineMusicCommand(
  [save, load, list, show, remove],
  {
    name: 'playlist',
    description: 'Save the queue as a playlist and play it again later',
  },
);

/**
 * Suggests the playlists of the user while they type a name.
 *
 * @param interaction - The autocomplete request.
 */
export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  await interaction.respond(
    playlistNames(interaction.user.id, interaction.options.getFocused()).map(
      name => ({ name, value: name }),
    ),
  );
}
