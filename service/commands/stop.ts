import { stopMusic } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';
import { clearPanel } from './shared/music-panel';

/** The `/stop` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'stop',
  description: 'Stop the music and clear the queue',
  run: async context => {
    await stopMusic(context);
    await clearPanel(context.guildId);
    return '⏹️ Paré la música y vacié la cola.';
  },
});
