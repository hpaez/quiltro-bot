import { pauseMusic } from '../business-logic/music';
import { defineMusicCommand } from './shared/music-command';

/** The `/pause` slash command. */
export const { data, execute } = defineMusicCommand({
  name: 'pause',
  description: 'Pause the music',
  run: async context => {
    await pauseMusic(context);
    return '⏸️ Música en pausa. Con `/resume` seguimos.';
  },
});
