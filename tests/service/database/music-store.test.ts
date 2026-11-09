import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IN_MEMORY, openDatabase } from '../../../service/database/connection';
import {
  createMusicStore,
  HISTORY_LIMIT,
} from '../../../service/database/music-store';
import type { MusicStore } from '../../../service/database/types/music-store.types';

const song = (title: string, uri?: string) => ({
  title,
  author: 'Artist',
  uri,
  durationMs: 1000,
});

describe('music store', () => {
  let db: DatabaseSync;
  let store: MusicStore;

  beforeEach(() => {
    db = openDatabase(IN_MEMORY);
    store = createMusicStore(db);
  });

  afterEach(() => {
    db.close();
  });

  it('[ERROR] has no playlist that was never saved', () => {
    expect(store.getPlaylist('user-1', 'Gym')).toBeUndefined();
    expect(store.listPlaylists('user-1')).toEqual([]);
  });

  it('[ERROR] cannot delete a playlist that does not exist', () => {
    expect(store.deletePlaylist('user-1', 'Gym')).toBe(false);
  });

  it('[ERROR] keeps the table as it was when saving fails', () => {
    store.savePlaylist('user-1', 'Gym', [song('A', 'https://a')]);
    const broken = { ...song('B'), title: undefined } as unknown as ReturnType<
      typeof song
    >;

    expect(() => store.savePlaylist('user-1', 'Gym', [broken])).toThrow();
    expect(store.getPlaylist('user-1', 'Gym')?.tracks).toHaveLength(1);
  });

  it('[SUCCESS] saves a playlist and reads its songs in order', () => {
    const replaced = store.savePlaylist('user-1', 'Gym', [
      song('A', 'https://a'),
      song('B'),
    ]);

    expect(replaced).toBe(false);
    expect(store.getPlaylist('user-1', 'Gym')?.tracks).toEqual([
      { title: 'A', author: 'Artist', uri: 'https://a', durationMs: 1000 },
      { title: 'B', author: 'Artist', uri: undefined, durationMs: 1000 },
    ]);
  });

  it('[SUCCESS] replaces a playlist with the same name, whatever the case', () => {
    store.savePlaylist('user-1', 'Gym', [song('A')]);

    const replaced = store.savePlaylist('user-1', 'gym', [
      song('B'),
      song('C'),
    ]);

    expect(replaced).toBe(true);
    expect(store.listPlaylists('user-1')).toEqual([
      { id: expect.any(Number) as unknown, name: 'Gym', trackCount: 2 },
    ]);
  });

  it('[SUCCESS] keeps the playlists of each user apart', () => {
    store.savePlaylist('user-1', 'Gym', [song('A')]);
    store.savePlaylist('user-2', 'Gym', [song('B'), song('C')]);

    expect(store.getPlaylist('user-1', 'Gym')?.tracks).toHaveLength(1);
    expect(store.getPlaylist('user-2', 'Gym')?.tracks).toHaveLength(2);
  });

  it('[SUCCESS] deletes a playlist with its songs', () => {
    store.savePlaylist('user-1', 'Gym', [song('A')]);

    expect(store.deletePlaylist('user-1', 'Gym')).toBe(true);
    expect(store.getPlaylist('user-1', 'Gym')).toBeUndefined();
    expect(
      db.prepare('SELECT count(*) AS n FROM playlist_tracks').get(),
    ).toEqual({ n: 0 });
  });

  it('[SUCCESS] lists the history newest first', () => {
    store.addHistory('guild-1', {
      ...song('First', 'https://1'),
      requesterId: 'u1',
    });
    store.addHistory('guild-1', { ...song('Second'), requesterId: undefined });
    store.addHistory('guild-2', { ...song('Other'), requesterId: 'u2' });

    const history = store.recentHistory('guild-1', 10);

    expect(history.map(entry => entry.title)).toEqual(['Second', 'First']);
    expect(history[1]).toMatchObject({ uri: 'https://1', requesterId: 'u1' });
    expect(history[0]?.requesterId).toBeUndefined();
    expect(history[0]?.playedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('[SUCCESS] keeps only the latest songs of each server', () => {
    for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
      store.addHistory('guild-1', {
        ...song(`S${index}`),
        requesterId: undefined,
      });
    }

    const all = store.recentHistory('guild-1', HISTORY_LIMIT + 50);

    expect(all).toHaveLength(HISTORY_LIMIT);
    expect(all[0]?.title).toBe(`S${HISTORY_LIMIT + 4}`);
  });
});
