import { setLoopMode } from '../business-logic/music';
import type { LoopMode } from '../business-logic/types/music.types';
import { defineMusicCommand } from './shared/music-command';

const MODE_OPTION = 'mode';

const MODE_TEXT: Record<LoopMode, string> = {
  off: '➡️ Sin repetición: cada canción suena una vez.',
  track: '🔂 Repito la canción que está sonando.',
  queue: '🔁 Repito toda la cola.',
};

/** The `/loop` slash command. */
export const { data, execute } = defineMusicCommand({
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
    return MODE_TEXT[mode];
  },
});
