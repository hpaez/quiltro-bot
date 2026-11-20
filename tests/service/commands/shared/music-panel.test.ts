import type { Client } from 'discord.js';
import type { LavalinkManager } from 'lavalink-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancelIdleLeave,
  getNowPlaying,
} from '../../../../service/business-logic/music';
import {
  clearPanel,
  PANEL_REFRESH_MS,
  refreshPanel,
  watchPlayers,
} from '../../../../service/commands/shared/music-panel';
import {
  LeaveReason,
  LoopMode,
} from '../../../../service/business-logic/types/music.types';
import { languageOf } from '../../../../service/business-logic/language';
import { recordHistory } from '../../../../service/business-logic/music-extras';
import { logger } from '../../../../service/helper/logger';
import { peekLavalink } from '../../../../service/integrations/lavalink';
import {
  type FakePlayer,
  asPlayer,
  makeMusicTrack,
  makePlayer,
  makeTrack,
} from '../../../support/music';
import { Language, t, useLanguage } from '../../../support/i18n';

vi.mock('../../../../service/business-logic/music');
vi.mock('../../../../service/business-logic/language', () => ({
  languageOf: vi.fn(() => 'es-419'),
}));
vi.mock('../../../../service/business-logic/music-extras');
vi.mock('../../../../service/integrations/lavalink');
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

type Handler = (...args: unknown[]) => void;

/** Lets the work that the handlers start in the background finish. */
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

/** A message the bot sent, which remembers how it was edited. */
const fakeMessage = () => ({ edit: vi.fn(() => Promise.resolve()) });

/** A channel the bot can write in (or not), found by the client when it is asked for. */
function fakeClient(channel: unknown) {
  const send = vi.fn();
  const fetch = vi.fn(() => Promise.resolve(channel));

  return {
    client: { channels: { fetch } } as unknown as Client,
    fetch,
    send,
  };
}

/** Starts watching and gives back the handler of each event of the Lavalink client. */
function watch(client: Client) {
  const handlers = new Map<string, Handler>();
  const on = vi.fn((event: string, handler: Handler) => {
    handlers.set(event, handler);
  });
  vi.mocked(peekLavalink).mockReturnValue({ on } as unknown as LavalinkManager);

  watchPlayers(client);

  return {
    on,
    emit: (event: string, ...args: unknown[]) => {
      handlers.get(event)?.(...args);
      return settle();
    },
  };
}

let guildCounter = 0;
/** A player in a server nobody used yet, as the panels outlive each test. */
function freshPlayer(overrides: Partial<FakePlayer> = {}) {
  guildCounter += 1;
  const player = makePlayer({
    guildId: `panel-guild-${guildCounter}`,
    ...overrides,
  });
  player.queue.current = makeTrack({ uri: 'https://youtu.be/one' });

  return player;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getNowPlaying).mockReturnValue({
    track: makeMusicTrack(),
    positionMs: 0,
    paused: false,
    volume: 50,
    loop: LoopMode.Off,
    upNext: 0,
  });
});

useLanguage(Language.SpanishLatam);

describe('watchPlayers', () => {
  it('[ERROR] does nothing when music is not configured', () => {
    vi.mocked(peekLavalink).mockReturnValue(undefined);
    const { client } = fakeClient(undefined);

    expect(() => {
      watchPlayers(client);
    }).not.toThrow();
  });

  it('[SUCCESS] listens to the events of the players', () => {
    const { client } = fakeClient(undefined);

    const { on } = watch(client);

    expect(on.mock.calls.map(([event]) => event).sort()).toEqual([
      'playerDestroy',
      'queueEnd',
      'trackError',
      'trackStart',
      'trackStuck',
    ]);
  });
});

describe('when a song starts', () => {
  it('[ERROR] shows nothing when the player has no song', async () => {
    const channel = { isSendable: () => true, send: vi.fn() };
    const { client, fetch } = fakeClient(channel);
    const { emit } = watch(client);
    const player = freshPlayer();
    player.queue.current = null;

    await emit('trackStart', asPlayer(player));

    expect(fetch).not.toHaveBeenCalled();
  });

  it('[ERROR] shows nothing when the player has no text channel', async () => {
    const { client, fetch } = fakeClient(undefined);
    const { emit } = watch(client);

    await emit('trackStart', asPlayer(freshPlayer({ textChannelId: null })));

    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['the channel is gone', undefined],
    ['the bot cannot write in the channel', { isSendable: () => false }],
  ])('[ERROR] shows nothing when %s', async (_, channel) => {
    const { client } = fakeClient(channel);
    const { emit } = watch(client);

    await emit('trackStart', asPlayer(freshPlayer()));

    expect(logger.error).not.toHaveBeenCalled();
  });

  it('[ERROR] shows nothing when the channel cannot be fetched', async () => {
    const client = {
      channels: { fetch: vi.fn(() => Promise.reject(new Error('Unknown'))) },
    } as unknown as Client;
    const { emit } = watch(client);

    await emit('trackStart', asPlayer(freshPlayer()));

    expect(logger.error).not.toHaveBeenCalled();
  });

  it('[ERROR] logs it when the message cannot be sent', async () => {
    const failure = new Error('Missing Permissions');
    const channel = {
      isSendable: () => true,
      send: vi.fn(() => Promise.reject(failure)),
    };
    const { client } = fakeClient(channel);
    const { emit } = watch(client);

    await emit('trackStart', asPlayer(freshPlayer()));

    expect(logger.error).toHaveBeenCalledWith(
      'Could not show the player',
      failure,
    );
  });

  it('[ERROR] still shows the player when the history cannot be saved', async () => {
    vi.mocked(recordHistory).mockImplementation(() => {
      throw new Error('disk full');
    });
    const channel = {
      isSendable: () => true,
      send: vi.fn(() => Promise.resolve(fakeMessage())),
    };
    const { client } = fakeClient(channel);
    const { emit } = watch(client);

    const player = freshPlayer();
    await emit('trackStart', asPlayer(player), player.queue.current);

    expect(logger.warn).toHaveBeenCalledWith(
      'Could not save a song in the history',
      expect.any(Error),
    );
    expect(channel.send).toHaveBeenCalled();
  });

  it('[SUCCESS] remembers the song in the history of the server', async () => {
    const { client } = fakeClient(undefined);
    const { emit } = watch(client);
    const player = freshPlayer();

    await emit('trackStart', asPlayer(player), player.queue.current);

    expect(recordHistory).toHaveBeenCalledWith(
      player.guildId,
      player.queue.current,
    );
  });

  it('[SUCCESS] sends the player with its buttons', async () => {
    const send = vi.fn(() => Promise.resolve(fakeMessage()));
    const { client, fetch } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);

    await emit('trackStart', asPlayer(freshPlayer()));

    expect(fetch).toHaveBeenCalledWith('text-1');
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        embeds: expect.any(Array) as unknown[],
        components: expect.any(Array) as unknown[],
      }),
    );
  });

  it('[SUCCESS] retires the previous message when the next song starts', async () => {
    const first = fakeMessage();
    const send = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(fakeMessage());
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);
    const player = freshPlayer();

    await emit('trackStart', asPlayer(player));
    await emit('trackStart', asPlayer(player));

    expect(first.edit).toHaveBeenCalledWith({ components: [] });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('[SUCCESS] keeps the same message while one song repeats', async () => {
    const send = vi.fn(() => Promise.resolve(fakeMessage()));
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);
    const player = freshPlayer({ repeatMode: 'track' });

    await emit('trackStart', asPlayer(player));
    await emit('trackStart', asPlayer(player));

    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('when a song fails', () => {
  const sendable = () => {
    const send = vi.fn();
    return { send, channel: { isSendable: () => true, send } };
  };

  it('[SUCCESS] logs the problem and tells the channel the song is skipped', async () => {
    const { send, channel } = sendable();
    const { client } = fakeClient(channel);
    const { emit } = watch(client);
    const exception = { message: 'blocked' };

    await emit(
      'trackError',
      asPlayer(freshPlayer()),
      makeTrack({ title: 'Broken song' }),
      { exception },
    );

    expect(logger.warn).toHaveBeenCalledWith(
      'A song could not be played',
      exception,
    );
    expect(send).toHaveBeenCalledWith(
      '⚠️ No pude reproducir **Broken song**. Paso a la siguiente.',
    );
  });

  it('[SUCCESS] says "la canción" when it does not know which song failed', async () => {
    const { send, channel } = sendable();
    const { client } = fakeClient(channel);
    const { emit } = watch(client);

    await emit('trackError', asPlayer(freshPlayer()), null, { exception: {} });

    expect(send).toHaveBeenCalledWith(
      expect.stringContaining('**la canción**'),
    );
  });

  it('[SUCCESS] tells the channel when a song gets stuck', async () => {
    const { send, channel } = sendable();
    const { client } = fakeClient(channel);
    const { emit } = watch(client);

    await emit(
      'trackStuck',
      asPlayer(freshPlayer()),
      makeTrack({ title: 'Slow song' }),
    );

    expect(send).toHaveBeenCalledWith(
      '⚠️ Se trabó **Slow song**. Paso a la siguiente.',
    );
  });

  it('[SUCCESS] stays quiet when there is nowhere to write', async () => {
    const { client } = fakeClient(undefined);
    const { emit } = watch(client);

    await emit('trackStuck', asPlayer(freshPlayer()), makeTrack());

    expect(logger.error).not.toHaveBeenCalled();
  });
});

describe('when the music ends', () => {
  async function withPanel(player: FakePlayer) {
    const message = fakeMessage();
    const send = vi.fn(() => Promise.resolve(message));
    const { client } = fakeClient({ isSendable: () => true, send });
    const watcher = watch(client);
    await watcher.emit('trackStart', asPlayer(player));

    return { ...watcher, message, send };
  }

  it('[ERROR] only logs it when the goodbye cannot be sent', async () => {
    const failure = new Error('Missing Access');
    const send = vi.fn(() => Promise.reject(failure));
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);

    await emit('playerDestroy', asPlayer(freshPlayer()), LeaveReason.Alone);

    expect(logger.error).toHaveBeenCalledWith('Could not say goodbye', failure);
  });

  it('[SUCCESS] takes the buttons off when the queue ends', async () => {
    const player = freshPlayer();
    const { emit, message } = await withPanel(player);

    await emit('queueEnd', asPlayer(player));

    expect(message.edit).toHaveBeenCalledWith({ components: [] });
  });

  it('[SUCCESS] cancels the idle leave and takes the buttons off when the player is destroyed', async () => {
    const player = freshPlayer();
    const { emit, message } = await withPanel(player);

    await emit('playerDestroy', asPlayer(player));

    expect(cancelIdleLeave).toHaveBeenCalledWith(player.guildId);
    expect(message.edit).toHaveBeenCalledWith({ components: [] });
  });

  it('[SUCCESS] speaks in the language of the server of the player', async () => {
    const player = freshPlayer({ voiceChannelId: 'voice-7' });
    const { emit, send } = await withPanel(player);
    vi.mocked(languageOf)
      .mockReturnValueOnce(Language.English)
      .mockReturnValueOnce(Language.English);

    await emit('playerDestroy', asPlayer(player), LeaveReason.Alone);

    expect(languageOf).toHaveBeenCalledWith({ guildId: player.guildId });
    expect(send).toHaveBeenCalledWith(
      t({
        id: 'music.panel.leftAloneFrom',
        params: { channel: '<#voice-7>' },
        language: Language.English,
      }),
    );
  });

  it('[SUCCESS] says it left because nobody was listening', async () => {
    const player = freshPlayer({ voiceChannelId: 'voice-7' });
    const { emit, send } = await withPanel(player);

    await emit('playerDestroy', asPlayer(player), LeaveReason.Alone);

    expect(send).toHaveBeenLastCalledWith(
      '👋 Me desconecté de <#voice-7> porque no quedó nadie escuchando.',
    );
  });

  it('[SUCCESS] names no channel when the player has none', async () => {
    const player = freshPlayer({ voiceChannelId: null as unknown as string });
    const { emit, send } = await withPanel(player);

    await emit('playerDestroy', asPlayer(player), LeaveReason.Alone);

    expect(send).toHaveBeenLastCalledWith(
      '👋 Me desconecté del canal de voz porque no quedó nadie escuchando.',
    );
  });

  it('[SUCCESS] says it left because the queue ran out of music', async () => {
    const player = freshPlayer();
    const { emit, send } = await withPanel(player);

    await emit('playerDestroy', asPlayer(player), LeaveReason.QueueEmpty);

    expect(send).toHaveBeenLastCalledWith(
      '👋 Me desconecté porque se acabó la música de la cola. Usa `/music play` cuando quieras más.',
    );
  });

  it.each([
    ['/leave', 'Left by command'],
    ['no reason', undefined],
  ])('[SUCCESS] says nothing more when it left by %s', async (_, reason) => {
    const player = freshPlayer();
    const { emit, send } = await withPanel(player);
    send.mockClear();

    await emit('playerDestroy', asPlayer(player), reason);

    expect(send).not.toHaveBeenCalled();
  });
});

describe('refreshing the player', () => {
  async function onScreen() {
    const player = freshPlayer();
    const message = fakeMessage();
    const send = vi.fn(() => Promise.resolve(message));
    const { client } = fakeClient({ isSendable: () => true, send });
    await watch(client).emit('trackStart', asPlayer(player));
    message.edit.mockClear();

    return { player, message };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it('[ERROR] does nothing when the server has no player on screen', async () => {
    await expect(refreshPanel('nobody-here')).resolves.toBeUndefined();
    expect(getNowPlaying).not.toHaveBeenCalled();
  });

  it('[ERROR] leaves the message as it is when nothing plays', async () => {
    const { player, message } = await onScreen();
    vi.mocked(getNowPlaying).mockImplementation(() => {
      throw new Error('Nothing plays');
    });

    await refreshPanel(player.guildId);

    expect(message.edit).not.toHaveBeenCalled();
  });

  it('[ERROR] stops redrawing a message that is gone', async () => {
    const { player, message } = await onScreen();
    message.edit.mockRejectedValueOnce(new Error('Unknown Message'));

    await refreshPanel(player.guildId);
    await refreshPanel(player.guildId);

    expect(message.edit).toHaveBeenCalledOnce();
  });

  it('[ERROR] keeps redrawing the new player when the old message fails late', async () => {
    const first = fakeMessage();
    const second = fakeMessage();
    const send = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);
    const player = freshPlayer();
    await emit('trackStart', asPlayer(player));
    const lateFailure = Promise.withResolvers<void>();
    first.edit.mockReturnValueOnce(lateFailure.promise);

    const refreshing = refreshPanel(player.guildId);
    await emit('trackStart', asPlayer(player));
    lateFailure.reject(new Error('Unknown Message'));
    await refreshing;
    second.edit.mockClear();
    await refreshPanel(player.guildId);

    expect(second.edit).toHaveBeenCalledOnce();
  });

  it('[SUCCESS] redraws the message with how the player is now', async () => {
    const { player, message } = await onScreen();

    await refreshPanel(player.guildId);

    expect(getNowPlaying).toHaveBeenCalledWith(player.guildId);
    expect(message.edit).toHaveBeenCalledWith(
      expect.objectContaining({ embeds: expect.any(Array) as unknown }),
    );
  });

  it('[SUCCESS] redraws it by itself while the song plays, until it is cleared', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { player, message } = await onScreen();

    await vi.advanceTimersByTimeAsync(PANEL_REFRESH_MS * 2);
    expect(message.edit).toHaveBeenCalledTimes(2);

    await clearPanel(player.guildId);
    message.edit.mockClear();
    await vi.advanceTimersByTimeAsync(PANEL_REFRESH_MS * 2);
    expect(message.edit).not.toHaveBeenCalled();
  });
});

describe('clearPanel', () => {
  it('[ERROR] does nothing for a server with no player on screen', async () => {
    await expect(clearPanel('nobody-here')).resolves.toBeUndefined();
  });

  it('[ERROR] does not fail when the message is already gone', async () => {
    const message = {
      edit: vi.fn(() => Promise.reject(new Error('Unknown Message'))),
    };
    const send = vi.fn(() => Promise.resolve(message));
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);
    const player = freshPlayer();
    await emit('trackStart', asPlayer(player));

    await expect(clearPanel(player.guildId)).resolves.toBeUndefined();
  });

  it('[SUCCESS] takes the buttons off only once', async () => {
    const message = fakeMessage();
    const send = vi.fn(() => Promise.resolve(message));
    const { client } = fakeClient({ isSendable: () => true, send });
    const { emit } = watch(client);
    const player = freshPlayer();
    await emit('trackStart', asPlayer(player));

    await clearPanel(player.guildId);
    await clearPanel(player.guildId);

    expect(message.edit).toHaveBeenCalledTimes(1);
  });
});
