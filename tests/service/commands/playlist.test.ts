import type { Mock } from 'vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listPlaylists,
  loadPlaylist,
  playlistNames,
  removePlaylist,
  saveQueueAsPlaylist,
  showPlaylist,
} from '../../../service/business-logic/music-extras';
import { assertMayListen } from '../../../service/business-logic/music';
import * as playlist from '../../../service/commands/playlist';
import { UserError } from '../../../service/helper/errors';
import {
  fakeMusicInteraction,
  makeMusicTrack,
  repliedWith,
} from '../../support/music';
import { PlayKind } from '../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/music');
vi.mock('../../../service/business-logic/music-extras');
vi.mock('../../../service/commands/shared/music-panel', () => ({
  clearPanel: vi.fn(() => Promise.resolve()),
  refreshPanel: vi.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

const run = (
  name: string,
  options: Parameters<typeof fakeMusicInteraction>[0] = {},
) => {
  const fake = fakeMusicInteraction({ strings: { name: 'Gym' }, ...options });
  (
    fake.interaction.options as unknown as { getSubcommand: Mock }
  ).getSubcommand.mockReturnValue(name);

  return {
    ...fake,
    done: () => playlist.execute(fake.interaction),
  };
};

useLanguage(Language.Spanish);

describe('/playlist', () => {
  it('[ERROR] refuses an action it does not know', async () => {
    const { done } = run('rename');

    await expect(done()).rejects.toThrow(/rename/);
  });

  it('[ERROR] lets the error of the business logic go through', async () => {
    vi.mocked(saveQueueAsPlaylist).mockImplementation(() => {
      throw new UserError('nada sonando');
    });
    const { done, editReply } = run('save');

    await expect(done()).rejects.toThrow('nada sonando');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[ERROR] does not save what plays in a channel without access', async () => {
    vi.mocked(assertMayListen).mockImplementation(() => {
      throw new UserError('sin acceso');
    });
    const { done } = run('save');

    await expect(done()).rejects.toThrow('sin acceso');
    expect(saveQueueAsPlaylist).not.toHaveBeenCalled();
  });

  it('[SUCCESS] is a command of servers, named playlist', () => {
    expect(playlist.data.name).toBe('playlist');
    expect(playlist.data.toJSON().options?.map(option => option.name)).toEqual([
      'save',
      'load',
      'list',
      'show',
      'delete',
    ]);
  });

  it('[SUCCESS] save keeps the queue', async () => {
    vi.mocked(saveQueueAsPlaylist).mockReturnValue({
      name: 'Gym',
      songs: 3,
      replaced: false,
    });
    const { done, editReply } = run('save');

    await done();

    expect(saveQueueAsPlaylist).toHaveBeenCalledWith(expect.anything(), 'Gym');
    expect(repliedWith(editReply)).toContain('Guardé');
  });

  it('[SUCCESS] save says when it replaced one', async () => {
    vi.mocked(saveQueueAsPlaylist).mockReturnValue({
      name: 'Gym',
      songs: 3,
      replaced: true,
    });
    const { done, editReply } = run('save');

    await done();

    expect(repliedWith(editReply)).toContain('Reemplacé');
  });

  it('[SUCCESS] load plays it', async () => {
    vi.mocked(loadPlaylist).mockResolvedValue({
      name: 'Gym',
      kind: PlayKind.Playlist,
      first: makeMusicTrack(),
      added: 3,
      playlistName: 'Gym',
      totalDurationMs: 1000,
      queuePosition: 0,
    });
    const { done, editReply } = run('load');

    await done();

    expect(loadPlaylist).toHaveBeenCalledWith(expect.anything(), 'Gym');
    expect(repliedWith(editReply)).toHaveProperty('embeds');
  });

  it('[SUCCESS] list shows the playlists of the user', async () => {
    vi.mocked(listPlaylists).mockReturnValue([
      { id: 1, name: 'Gym', trackCount: 2 },
    ]);
    const { done, editReply } = run('list');

    await done();

    expect(listPlaylists).toHaveBeenCalledWith('user-1');
    expect(JSON.stringify(repliedWith(editReply))).toContain('Gym');
  });

  it('[SUCCESS] list says when there are none', async () => {
    vi.mocked(listPlaylists).mockReturnValue([]);
    const { done, editReply } = run('list');

    await done();

    expect(JSON.stringify(repliedWith(editReply))).toContain(
      'No tienes playlists',
    );
  });

  it('[SUCCESS] show lists its songs, and says how many more there are', async () => {
    const song = { title: 'S', author: 'A', uri: undefined, durationMs: 1 };
    vi.mocked(showPlaylist).mockReturnValue({
      id: 1,
      name: 'Gym',
      tracks: Array.from({ length: 17 }, () => song),
    });
    const { done, editReply } = run('show');

    await done();

    expect(JSON.stringify(repliedWith(editReply))).toContain('y 2 más');
  });

  it('[SUCCESS] show tells an empty playlist', async () => {
    vi.mocked(showPlaylist).mockReturnValue({ id: 1, name: 'Gym', tracks: [] });
    const { done, editReply } = run('show');

    await done();

    expect(JSON.stringify(repliedWith(editReply))).toContain('Está vacía');
  });

  it('[SUCCESS] delete removes it', async () => {
    vi.mocked(removePlaylist).mockReturnValue('Gym');
    const { done, editReply } = run('delete');

    await done();

    expect(removePlaylist).toHaveBeenCalledWith('user-1', 'Gym');
    expect(repliedWith(editReply)).toContain('Borré');
  });

  it('[SUCCESS] suggests the names of the playlists of the user', async () => {
    vi.mocked(playlistNames).mockReturnValue(['Gym']);
    const { autocomplete, respond } = fakeMusicInteraction({ focused: 'g' });

    await playlist.autocomplete(autocomplete);

    expect(playlistNames).toHaveBeenCalledWith('user-1', 'g');
    expect(respond).toHaveBeenCalledWith([{ name: 'Gym', value: 'Gym' }]);
  });
});
