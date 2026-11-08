import { skipMusic } from '../business-logic/music';
import { shorten } from '../helper/string';
import { clearPanel } from './shared/music-panel';
import { defineMusicCommand } from './shared/music-command';

const TITLE_LENGTH = 70;

/** The `/skip` slash command. */
export const { data, execute } = defineMusicCommand({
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
});
