import type { AutocompleteInteraction } from 'discord.js';
import {
  getNowPlaying,
  getQueue,
  leaveVoice,
  pauseMusic,
  playMusic,
  removeFromQueue,
  resumeMusic,
  searchSuggestions,
  setLoopMode,
  setMusicVolume,
  shuffleQueue,
  skipMusic,
  stopMusic,
} from '../business-logic/music';
import {
  getHistory,
  lyricsOf,
  MUSIC_FILTERS,
  previousMusic,
  seekMusic,
  setMusicFilter,
  setSponsorBlock,
} from '../business-logic/music-extras';
import type { MusicFilter } from '../business-logic/music-extras';
import { updateMusicSettings } from '../business-logic/music-access';
import type { LoopMode } from '../business-logic/types/music.types';
import { parseClock } from '../helper/duration';
import { formatDuration } from '../helper/date';
import { UserError } from '../helper/errors';
import { shorten } from '../helper/string';
import {
  buildAddedEmbed,
  buildHistoryEmbed,
  buildLyricsEmbed,
  buildPlayerMessage,
  buildQueueEmbed,
} from './embeds/music';
import type { MusicSubcommand } from './shared/music-command';
import { defineMusicCommand } from './shared/music-command';
import { clearPanel } from './shared/music-panel';

const QUERY_OPTION = 'query';
const PAGE_OPTION = 'page';
const LEVEL_OPTION = 'level';
const MODE_OPTION = 'mode';
const POSITION_OPTION = 'position';
const TITLE_LENGTH = 70;
const TIME_OPTION = 'time';
const SONG_OPTION = 'song';
const FILTER_OPTION = 'effect';
const DJ_ROLE_OPTION = 'dj-role';
const CLEAR_DJ_OPTION = 'clear-dj';
const VOTE_SKIP_OPTION = 'vote-skip';
const SPONSORBLOCK_OPTION = 'sponsorblock';

const LOOP_TEXT: Record<LoopMode, string> = {
  off: '➡️ Sin repetición: cada canción suena una vez.',
  track: '🔂 Repito la canción que está sonando.',
  queue: '🔁 Repito toda la cola.',
};

const play: MusicSubcommand = {
  name: 'play',
  description:
    'Play a song or playlist from YouTube, Spotify or SoundCloud, or search one by name',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(QUERY_OPTION)
        .setDescription('Name of the song, or a link to a song or playlist')
        .setRequired(true)
        .setAutocomplete(true),
    ),
  run: async (context, interaction) => {
    const channel = context.voiceChannelId
      ? interaction.guild?.channels.cache.get(context.voiceChannelId)
      : undefined;
    // Stage channels have no `speakable`: for them being able to join is all that is checked.
    if (
      channel?.isVoiceBased() &&
      (!channel.joinable || ('speakable' in channel && !channel.speakable))
    ) {
      throw new UserError(
        '🚫 No tengo permisos para entrar y hablar en ese canal de voz.',
      );
    }

    const result = await playMusic(
      context,
      interaction.options.getString(QUERY_OPTION, true),
    );
    return { embeds: [buildAddedEmbed(result)] };
  },
};

const pause: MusicSubcommand = {
  name: 'pause',
  description: 'Pause the music',
  run: async context => {
    await pauseMusic(context);
    return '⏸️ Música en pausa. Con `/music resume` seguimos.';
  },
};

const resume: MusicSubcommand = {
  name: 'resume',
  description: 'Resume the music after a pause',
  run: async context => {
    await resumeMusic(context);
    return '▶️ Seguimos con la música.';
  },
};

const skip: MusicSubcommand = {
  name: 'skip',
  description: 'Skip the song that is playing',
  run: async context => {
    const { skipped, next, vote } = await skipMusic(context);
    const title = shorten(skipped.title, TITLE_LENGTH);

    if (vote) {
      return `🗳️ Voto para saltar **${title}**: ${vote.votes}/${vote.needed}.`;
    }

    if (!next) {
      // After the last song there is no next message to take over the player.
      await clearPanel(context.guildId);
      return `⏭️ Salté **${title}**. Era la última canción de la cola.`;
    }

    return `⏭️ Salté **${title}**. Ahora suena **${shorten(next.title, TITLE_LENGTH)}**.`;
  },
};

const stop: MusicSubcommand = {
  name: 'stop',
  description: 'Stop the music and clear the queue',
  run: async context => {
    await stopMusic(context);
    await clearPanel(context.guildId);
    return '⏹️ Paré la música y vacié la cola.';
  },
};

const queue: MusicSubcommand = {
  name: 'queue',
  description: 'Show the songs waiting in the queue',
  options: builder =>
    builder.addIntegerOption(option =>
      option
        .setName(PAGE_OPTION)
        .setDescription('Page of the queue to show (10 songs each)')
        .setMinValue(1),
    ),
  run: (context, interaction) =>
    Promise.resolve({
      embeds: [
        buildQueueEmbed(
          getQueue(
            context.guildId,
            interaction.options.getInteger(PAGE_OPTION) ?? 1,
          ),
        ),
      ],
    }),
};

const nowplaying: MusicSubcommand = {
  name: 'nowplaying',
  description: 'Show the song that is playing now',
  run: context =>
    Promise.resolve(buildPlayerMessage(getNowPlaying(context.guildId))),
};

const volume: MusicSubcommand = {
  name: 'volume',
  description: 'Change the volume of the music',
  options: builder =>
    builder.addIntegerOption(option =>
      option
        .setName(LEVEL_OPTION)
        .setDescription('Volume in percent (1 to 100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true),
    ),
  run: async (context, interaction) => {
    const level = interaction.options.getInteger(LEVEL_OPTION, true);
    await setMusicVolume(context, level);
    return `🔊 Volumen al **${level}%**.`;
  },
};

const loop: MusicSubcommand = {
  name: 'loop',
  description: 'Repeat the song, the whole queue, or nothing',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(MODE_OPTION)
        .setDescription('What to repeat')
        .setRequired(true)
        .addChoices(
          { name: 'Off', value: 'off' },
          { name: 'Song', value: 'track' },
          { name: 'Queue', value: 'queue' },
        ),
    ),
  run: async (context, interaction) => {
    const mode = interaction.options.getString(MODE_OPTION, true) as LoopMode;
    await setLoopMode(context, mode);
    return LOOP_TEXT[mode];
  },
};

const shuffle: MusicSubcommand = {
  name: 'shuffle',
  description: 'Shuffle the songs waiting in the queue',
  run: async context =>
    `🔀 Mezclé **${await shuffleQueue(context)}** canciones de la cola.`,
};

const remove: MusicSubcommand = {
  name: 'remove',
  description: 'Take a song out of the queue',
  options: builder =>
    builder.addIntegerOption(option =>
      option
        .setName(POSITION_OPTION)
        .setDescription('Number of the song in /music queue')
        .setMinValue(1)
        .setRequired(true),
    ),
  run: async (context, interaction) => {
    const removed = await removeFromQueue(
      context,
      interaction.options.getInteger(POSITION_OPTION, true),
    );
    return `🗑️ Quité **${shorten(removed.title, TITLE_LENGTH)}** de la cola.`;
  },
};

const leave: MusicSubcommand = {
  name: 'leave',
  description: 'Leave the voice channel and forget the queue',
  run: async context => {
    await leaveVoice(context);
    return '👋 Me salí del canal de voz.';
  },
};

const seek: MusicSubcommand = {
  name: 'seek',
  description: 'Jump to another moment of the song',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(TIME_OPTION)
        .setDescription('Where to go: 1:30, 90 (seconds) or 1m30s')
        .setRequired(true),
    ),
  run: async (context, interaction) => {
    const text = interaction.options.getString(TIME_OPTION, true);
    const position = parseClock(text);
    if (position === undefined) {
      throw new UserError(
        '⏩ No entendí ese momento. Prueba con `1:30`, `90` (segundos) o `1m30s`.',
      );
    }

    const result = await seekMusic(context, position);
    return `⏩ Fui al minuto **${formatDuration(result.positionMs)}** de **${shorten(result.track.title, TITLE_LENGTH)}**.`;
  },
};

const previous: MusicSubcommand = {
  name: 'previous',
  description: 'Go back to the song that played before',
  run: async context => {
    const track = await previousMusic(context);
    return `⏮️ Volví a **${shorten(track.title, TITLE_LENGTH)}**.`;
  },
};

const history: MusicSubcommand = {
  name: 'history',
  description: 'Show the songs that played lately in this server',
  run: context =>
    Promise.resolve({
      embeds: [buildHistoryEmbed(getHistory(context.guildId))],
    }),
};

const lyrics: MusicSubcommand = {
  name: 'lyrics',
  description: 'Show the lyrics of the song that plays, or of one you name',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(SONG_OPTION)
        .setDescription('Song to look for (by default, the one that plays)'),
    ),
  run: async (context, interaction) => ({
    embeds: [
      buildLyricsEmbed(
        await lyricsOf(
          context,
          interaction.options.getString(SONG_OPTION) ?? undefined,
        ),
      ),
    ],
  }),
};

const FILTER_NAMES: Record<MusicFilter, string> = {
  'off': 'Sin filtro',
  'bassboost': 'Graves potenciados',
  'nightcore': 'Nightcore',
  'vaporwave': 'Vaporwave',
  '8d': 'Audio 8D',
  'karaoke': 'Karaoke',
};

const filter: MusicSubcommand = {
  name: 'filter',
  description: 'Change how the music sounds',
  options: builder =>
    builder.addStringOption(option =>
      option
        .setName(FILTER_OPTION)
        .setDescription('The effect')
        .setRequired(true)
        .addChoices(
          ...MUSIC_FILTERS.map(value => ({
            name: FILTER_NAMES[value],
            value,
          })),
        ),
    ),
  run: async (context, interaction) => {
    const name = interaction.options.getString(
      FILTER_OPTION,
      true,
    ) as MusicFilter;
    await setMusicFilter(context, name);
    return name === 'off'
      ? '🎚️ Quité el filtro.'
      : `🎚️ Filtro activado: **${FILTER_NAMES[name]}**.`;
  },
};

const setup: MusicSubcommand = {
  name: 'setup',
  description:
    'Choose who controls the music and how songs are skipped (needs Manage Server)',
  options: builder =>
    builder
      .addRoleOption(option =>
        option
          .setName(DJ_ROLE_OPTION)
          .setDescription(
            'Only this role (and managers) can control the music',
          ),
      )
      .addBooleanOption(option =>
        option
          .setName(CLEAR_DJ_OPTION)
          .setDescription('Remove the DJ role: everybody controls the music'),
      )
      .addBooleanOption(option =>
        option
          .setName(VOTE_SKIP_OPTION)
          .setDescription('Skipping needs the vote of most listeners'),
      )
      .addBooleanOption(option =>
        option
          .setName(SPONSORBLOCK_OPTION)
          .setDescription('Skip the parts of a video that are not music'),
      ),
  run: async (context, interaction) => {
    if (!context.canManage) {
      throw new UserError(
        '🔒 Necesitas el permiso «Administrar servidor» para cambiar esto.',
      );
    }

    const role = interaction.options.getRole(DJ_ROLE_OPTION);
    const clear = interaction.options.getBoolean(CLEAR_DJ_OPTION);
    const votes = interaction.options.getBoolean(VOTE_SKIP_OPTION);
    const sponsor = interaction.options.getBoolean(SPONSORBLOCK_OPTION);

    if (sponsor !== null) await setSponsorBlock(context, sponsor);
    const settings = updateMusicSettings(context.guildId, {
      djRoleId: clear ? null : (role?.id ?? undefined),
      voteSkip: votes ?? undefined,
    });

    return [
      '⚙️ **Ajustes de música**',
      `• Rol DJ: ${settings.djRoleId ? `<@&${settings.djRoleId}>` : 'nadie (todos controlan)'}`,
      `• Saltar con votos: ${settings.voteSkip ? 'sí' : 'no'}`,
      `• SponsorBlock: ${settings.sponsorBlock ? 'sí' : 'no'}`,
    ].join('\n');
  },
};

/** The `/music` slash command: every music action, in the order Discord lists them. */
export const { data, execute } = defineMusicCommand([
  play,
  pause,
  resume,
  skip,
  stop,
  queue,
  nowplaying,
  volume,
  loop,
  shuffle,
  remove,
  seek,
  previous,
  history,
  lyrics,
  filter,
  setup,
  leave,
]);

/**
 * Suggests songs while the user types in `/music play` (the only option with suggestions).
 *
 * @param interaction - The autocomplete request.
 */
export async function autocomplete(
  interaction: AutocompleteInteraction,
): Promise<void> {
  await interaction.respond(
    await searchSuggestions(
      interaction.options.getFocused(),
      interaction.user.id,
    ),
  );
}
