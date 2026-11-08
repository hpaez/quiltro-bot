import { getQueue } from '../business-logic/music';
import { buildQueueEmbed } from './embeds/music';
import { defineMusicCommand } from './shared/music-command';

const PAGE_OPTION = 'page';

/** The `/queue` slash command: the songs waiting. */
export const { data, execute } = defineMusicCommand({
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
});
