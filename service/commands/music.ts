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
import type { LoopMode } from '../business-logic/types/music.types';
import { UserError } from '../helper/errors';
import { shorten } from '../helper/string';
import {
  buildAddedEmbed,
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
    const { skipped, next } = await skipMusic(context);
    const title = shorten(skipped.title, TITLE_LENGTH);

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
