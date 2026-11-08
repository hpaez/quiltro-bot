import { shuffleQueue } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';

/** The `/shuffle` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'shuffle',
  description: 'Shuffle the songs waiting in the queue',
  run: async context =>
    `🔀 Mezclé **${await shuffleQueue(context)}** canciones de la cola.`,
});
