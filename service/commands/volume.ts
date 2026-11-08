import { setMusicVolume } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';

const LEVEL_OPTION = 'level';

/** The `/volume` slash command. */
export const { data, execute } = defineMusicCommand({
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
});
