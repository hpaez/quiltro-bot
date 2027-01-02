import type { ChatInputCommandInteraction } from 'discord.js';
import { ApplicationIntegrationType, InteractionContextType } from 'discord.js';
import type { Mock } from 'vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  assertMayListen,
} from '../../../service/business-logic/music';
import type { QueuePage } from '../../../service/business-logic/types/music.types';
import * as music from '../../../service/commands/music';
import {
  clearPanel,
  refreshPanel,
} from '../../../service/commands/shared/music-panel';
import { UserError } from '../../../service/helper/errors';
import {
  fakeMusicInteraction,
  makeMusicTrack,
  repliedWith,
} from '../../support/music';
import {
  LoopMode,
  PlayKind,
} from '../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/music');
vi.mock('../../../service/commands/shared/music-panel', () => ({
  clearPanel: vi.fn(() => Promise.resolve()),
  refreshPanel: vi.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

/**
 * One action of `/music`, run the way Discord does it: `/music` with that subcommand.
 *
 * @param name - The subcommand.
 * @returns Something that runs it on a fake interaction.
 */
const action = (name: string) => ({
  execute: (interaction: ChatInputCommandInteraction) => {
    (
      interaction.options as unknown as { getSubcommand: Mock }
    ).getSubcommand.mockReturnValue(name);
    return music.execute(interaction);
  },
});

const leave = action('leave');
const loop = action('loop');
const nowplaying = action('nowplaying');
const pause = action('pause');
const play = action('play');
const queue = action('queue');
const remove = action('remove');
const resume = action('resume');
const shuffle = action('shuffle');
const skip = action('skip');
const stop = action('stop');
const volume = action('volume');

const ACTIONS: [string, ReturnType<typeof action>][] = [
  ['leave', leave],
  ['loop', loop],
  ['nowplaying', nowplaying],
  ['pause', pause],
  ['play', play],
  ['queue', queue],
  ['remove', remove],
  ['resume', resume],
  ['shuffle', shuffle],
  ['skip', skip],
  ['stop', stop],
  ['volume', volume],
];

/** What Discord gets from `/music`, with only the fields the tests read. */
const musicJson = () =>
  music.data.toJSON() as unknown as {
    name: string;
    contexts?: number[];
    integration_types?: number[];
    options?: {
      name: string;
      options?: { name: string; autocomplete?: boolean }[];
    }[];
  };

const CONTEXT = {
  guildId: 'guild-1',
  voiceChannelId: 'voice-1',
  textChannelId: 'text-1',
  canListenIn: expect.any(Function) as (channelId: string) => boolean,
  userId: 'user-1',
  roleIds: [],
  canManage: false,
  listeners: 1,
};

const emptyQueue: QueuePage = {
  current: undefined,
  tracks: [],
  page: 1,
  pages: 1,
  total: 0,
  totalDurationMs: 0,
  loop: LoopMode.Off,
};

useLanguage(Language.Spanish);

describe('/music', () => {
  it.each(ACTIONS)(
    '[ERROR] /music %s only works inside a server',
    async (_, command) => {
      const { interaction, editReply } = fakeMusicInteraction({
        guildId: null,
      });

      await expect(command.execute(interaction)).rejects.toThrow(UserError);

      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] refuses an action it does not know', async () => {
    const { interaction, editReply } = fakeMusicInteraction();

    await expect(action('dance').execute(interaction)).rejects.toThrow(/dance/);

    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] groups every music action under one command', () => {
    const json = musicJson();

    expect(json.name).toBe('music');
    expect(json.options?.map(({ name }) => name)).toEqual([
      'play',
      'pause',
      'resume',
      'skip',
      'stop',
      'queue',
      'nowplaying',
      'volume',
      'loop',
      'shuffle',
      'remove',
      'seek',
      'previous',
      'history',
      'lyrics',
      'filter',
      'setup',
      'leave',
    ]);
  });

  it('[SUCCESS] stays out of the limit of commands per user, since a music session uses many', () => {
    expect(music.skipsUserLimit).toBe(true);
  });

  it('[SUCCESS] can only be used in servers where the bot was added', () => {
    const json = musicJson();

    expect(json.contexts).toEqual([InteractionContextType.Guild]);
    expect(json.integration_types).toEqual([
      ApplicationIntegrationType.GuildInstall,
    ]);
  });
});

describe('/pause, /resume and /leave', () => {
  const cases = [
    ['pause', pause, pauseMusic, 'pausa'],
    ['resume', resume, resumeMusic, 'Seguimos'],
    ['leave', leave, leaveVoice, 'Me salí'],
  ] as const;

  it.each(cases)(
    '[ERROR] /%s lets the error of the business logic go through',
    async (_, command, action) => {
      vi.mocked(action).mockRejectedValue(new UserError('nada suena'));
      const { interaction, editReply } = fakeMusicInteraction();

      await expect(command.execute(interaction)).rejects.toThrow('nada suena');

      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it.each(cases)(
    '[SUCCESS] /%s does it and says so',
    async (_, command, action, text) => {
      const { interaction, editReply } = fakeMusicInteraction();

      await command.execute(interaction);

      expect(action).toHaveBeenCalledWith(CONTEXT);
      expect(repliedWith(editReply)).toContain(text);
    },
  );
});

describe('/stop', () => {
  it('[ERROR] leaves the buttons alone when the music could not be stopped', async () => {
    vi.mocked(stopMusic).mockRejectedValue(new UserError('no puedes'));
    const { interaction } = fakeMusicInteraction();

    await expect(stop.execute(interaction)).rejects.toThrow('no puedes');

    expect(clearPanel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] stops the music and takes the buttons off the player', async () => {
    const { interaction, editReply } = fakeMusicInteraction();

    await stop.execute(interaction);

    expect(stopMusic).toHaveBeenCalledWith(CONTEXT);
    expect(clearPanel).toHaveBeenCalledWith('guild-1');
    expect(repliedWith(editReply)).toContain('Paré');
  });
});

describe('/skip', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(skipMusic).mockRejectedValue(new UserError('nada suena'));
    const { interaction, editReply } = fakeMusicInteraction();

    await expect(skip.execute(interaction)).rejects.toThrow('nada suena');

    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] says what was skipped and what plays now', async () => {
    vi.mocked(skipMusic).mockResolvedValue({
      skipped: makeMusicTrack({ title: 'Old song' }),
      next: makeMusicTrack({ title: 'New song' }),
    });
    const { interaction, editReply } = fakeMusicInteraction();

    await skip.execute(interaction);

    const text = repliedWith(editReply) as string;
    expect(text).toContain('Old song');
    expect(text).toContain('Ahora suena **New song**');
    expect(clearPanel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] takes the buttons off the player after the last song', async () => {
    vi.mocked(skipMusic).mockResolvedValue({
      skipped: makeMusicTrack({ title: 'Last song' }),
      next: undefined,
    });
    const { interaction, editReply } = fakeMusicInteraction();

    await skip.execute(interaction);

    expect(clearPanel).toHaveBeenCalledWith('guild-1');
    expect(repliedWith(editReply)).toContain('última canción');
  });
});

describe('/shuffle', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(shuffleQueue).mockRejectedValue(new UserError('nada suena'));
    const { interaction } = fakeMusicInteraction();

    await expect(shuffle.execute(interaction)).rejects.toThrow('nada suena');
  });

  it('[SUCCESS] says how many songs were shuffled', async () => {
    vi.mocked(shuffleQueue).mockResolvedValue(7);
    const { interaction, editReply } = fakeMusicInteraction();

    await shuffle.execute(interaction);

    expect(shuffleQueue).toHaveBeenCalledWith(CONTEXT);
    expect(repliedWith(editReply)).toContain('**7**');
  });
});

describe('/loop', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(setLoopMode).mockRejectedValue(new UserError('nada suena'));
    const { interaction } = fakeMusicInteraction({ strings: { mode: 'off' } });

    await expect(loop.execute(interaction)).rejects.toThrow('nada suena');
  });

  it.each([
    ['off', 'Sin repetición'],
    ['track', 'Repito la canción'],
    ['queue', 'Repito toda la cola'],
  ])('[SUCCESS] mode %s is set and explained', async (mode, text) => {
    const { interaction, editReply } = fakeMusicInteraction({
      strings: { mode },
    });

    await loop.execute(interaction);

    expect(setLoopMode).toHaveBeenCalledWith(CONTEXT, mode);
    expect(repliedWith(editReply)).toContain(text);
  });
});

describe('/volume', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(setMusicVolume).mockRejectedValue(new UserError('nada suena'));
    const { interaction } = fakeMusicInteraction({ integers: { level: 70 } });

    await expect(volume.execute(interaction)).rejects.toThrow('nada suena');
  });

  it('[SUCCESS] sets the volume and says which', async () => {
    const { interaction, editReply } = fakeMusicInteraction({
      integers: { level: 70 },
    });

    await volume.execute(interaction);

    expect(setMusicVolume).toHaveBeenCalledWith(CONTEXT, 70);
    expect(repliedWith(editReply)).toContain('**70%**');
  });

  it('[SUCCESS] redraws the player on screen after answering', async () => {
    const { interaction, editReply } = fakeMusicInteraction({
      integers: { level: 70 },
    });

    await volume.execute(interaction);

    expect(refreshPanel).toHaveBeenCalledWith('guild-1');
    expect(editReply.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(refreshPanel).mock.invocationCallOrder[0] ?? 0,
    );
  });
});

describe('/remove', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(removeFromQueue).mockRejectedValue(new UserError('no existe'));
    const { interaction } = fakeMusicInteraction({
      integers: { position: 9 },
    });

    await expect(remove.execute(interaction)).rejects.toThrow('no existe');
  });

  it('[SUCCESS] says which song was taken out', async () => {
    vi.mocked(removeFromQueue).mockResolvedValue(
      makeMusicTrack({ title: 'Gone song' }),
    );
    const { interaction, editReply } = fakeMusicInteraction({
      integers: { position: 2 },
    });

    await remove.execute(interaction);

    expect(removeFromQueue).toHaveBeenCalledWith(CONTEXT, 2);
    expect(repliedWith(editReply)).toContain('**Gone song**');
  });
});

describe('/queue, /nowplaying without access to the channel', () => {
  it.each([
    ['queue', queue, getQueue],
    ['nowplaying', nowplaying, getNowPlaying],
  ])('[ERROR] /%s shows nothing', async (_, command, read) => {
    vi.mocked(assertMayListen).mockImplementation(() => {
      throw new UserError('sin acceso');
    });
    const { interaction, editReply } = fakeMusicInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('sin acceso');

    expect(read).not.toHaveBeenCalled();
    expect(editReply).not.toHaveBeenCalled();
  });
});

describe('/queue', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(getQueue).mockImplementation(() => {
      throw new UserError('nada suena');
    });
    const { interaction } = fakeMusicInteraction();

    await expect(queue.execute(interaction)).rejects.toThrow('nada suena');
  });

  it('[SUCCESS] shows the first page when none is asked for', async () => {
    vi.mocked(getQueue).mockReturnValue(emptyQueue);
    const { interaction, editReply } = fakeMusicInteraction();

    await queue.execute(interaction);

    expect(getQueue).toHaveBeenCalledWith('guild-1', 1);
    const reply = repliedWith(editReply) as {
      embeds: { toJSON: () => { title: string } }[];
    };
    expect(reply.embeds[0]?.toJSON().title).toContain('Cola');
  });

  it('[SUCCESS] shows the page that was asked for', async () => {
    vi.mocked(getQueue).mockReturnValue(emptyQueue);
    const { interaction } = fakeMusicInteraction({ integers: { page: 3 } });

    await queue.execute(interaction);

    expect(getQueue).toHaveBeenCalledWith('guild-1', 3);
  });
});

describe('/nowplaying', () => {
  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(getNowPlaying).mockImplementation(() => {
      throw new UserError('nada suena');
    });
    const { interaction, editReply } = fakeMusicInteraction();

    await expect(nowplaying.execute(interaction)).rejects.toThrow('nada suena');

    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows the song with the buttons of the player', async () => {
    vi.mocked(getNowPlaying).mockReturnValue({
      track: makeMusicTrack({ title: 'Playing song' }),
      positionMs: 1000,
      paused: false,
      volume: 50,
      loop: LoopMode.Off,
      upNext: 0,
    });
    const { interaction, editReply } = fakeMusicInteraction();

    await nowplaying.execute(interaction);

    const reply = repliedWith(editReply) as {
      embeds: { toJSON: () => { description: string } }[];
      components: { toJSON: () => { components: unknown[] } }[];
    };
    expect(reply.embeds[0]?.toJSON().description).toContain('Playing song');
    expect(reply.components[0]?.toJSON().components).toHaveLength(4);
  });
});

describe('/play', () => {
  const stageChannel = { isVoiceBased: (): boolean => true, joinable: true };
  const voiceChannel = { ...stageChannel, speakable: true };

  it.each([
    ['cannot join the channel', { ...voiceChannel, joinable: false }],
    ['cannot speak in the channel', { ...voiceChannel, speakable: false }],
  ])('[ERROR] refuses when the bot %s', async (_, channel) => {
    const { interaction, editReply } = fakeMusicInteraction({
      voiceChannel: channel,
      strings: { query: 'song' },
    });

    await expect(play.execute(interaction)).rejects.toThrow('permisos');

    expect(playMusic).not.toHaveBeenCalled();
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(playMusic).mockRejectedValue(new UserError('entra a un canal'));
    const { interaction } = fakeMusicInteraction({
      voiceChannelId: '',
      strings: { query: 'song' },
    });

    await expect(play.execute(interaction)).rejects.toThrow('entra a un canal');
  });

  it.each([
    ['a voice channel', voiceChannel],
    ['a stage channel, which has no speakable', stageChannel],
    ['a channel that is not for voice', { isVoiceBased: (): boolean => false }],
    ['a channel the bot does not know', undefined],
  ])('[SUCCESS] plays in %s', async (_, channel) => {
    vi.mocked(playMusic).mockResolvedValue({
      kind: PlayKind.Track,
      first: makeMusicTrack({ title: 'Wanted song' }),
      added: 1,
      playlistName: undefined,
      totalDurationMs: 180_000,
      queuePosition: 0,
    });
    const { interaction, editReply } = fakeMusicInteraction({
      voiceChannel: channel,
      strings: { query: 'wanted' },
    });

    await play.execute(interaction);

    expect(playMusic).toHaveBeenCalledWith(CONTEXT, 'wanted');
    const reply = repliedWith(editReply) as {
      embeds: { toJSON: () => { title: string; description: string } }[];
    };
    expect(reply.embeds[0]?.toJSON().title).toContain('Reproduciendo');
    expect(reply.embeds[0]?.toJSON().description).toContain('Wanted song');
  });

  it('[SUCCESS] asks Discord to suggest songs while the user types', () => {
    const option = musicJson()
      .options?.find(({ name }) => name === 'play')
      ?.options?.find(({ name }) => name === 'query');

    expect(option).toMatchObject({ autocomplete: true });
  });

  it('[SUCCESS] answers the autocomplete with the suggestions', async () => {
    const suggestions = [{ name: 'Daft Punk — One More Time', value: 'url' }];
    vi.mocked(searchSuggestions).mockResolvedValue(suggestions);
    const { autocomplete, respond } = fakeMusicInteraction({
      focused: 'daft',
    });

    await music.autocomplete(autocomplete);

    expect(searchSuggestions).toHaveBeenCalledWith('daft', 'user-1');
    expect(respond).toHaveBeenCalledWith(suggestions);
  });
});
