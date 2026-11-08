import { removeFromQueue } from '../business-logic/music';
import { shorten } from '../helper/string';
import { defineMusicCommand } from './shared/music-command';

const POSITION_OPTION = 'position';
const TITLE_LENGTH = 70;

/** The `/remove` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'remove',
  description: 'Take a song out of the queue',
  options: builder =>
    builder.addIntegerOption(option =>
      option
        .setName(POSITION_OPTION)
        .setDescription('Number of the song in /queue')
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
});
