import type { DatabaseSync } from 'node:sqlite';
import type {
  MusicStore,
  PlayedTrack,
  PlaylistSummary,
  SavedTrack,
} from './types/music-store.types';
import type { TrackRow } from './types/music-store.types';

export const HISTORY_LIMIT = 200;

/**
 * @param row - A song as SQLite returns it.
 * @returns The song, with the names the bot uses.
 */
const toSaved = (row: TrackRow): SavedTrack => ({
  title: row.title,
  author: row.author,
  uri: row.uri ?? undefined,
  durationMs: row.duration_ms,
});

/**
 * Builds the access to the playlists and the history of played songs.
 *
 * @param db - The open database, with the schema up to date.
 * @returns The store.
 */
export function createMusicStore(db: DatabaseSync): MusicStore {
  const findPlaylist = db.prepare(
    'SELECT id, name FROM playlists WHERE user_id = ? AND name = ?',
  );
  const insertPlaylist = db.prepare(
    'INSERT INTO playlists (user_id, name) VALUES (?, ?)',
  );
  const clearTracks = db.prepare(
    'DELETE FROM playlist_tracks WHERE playlist_id = ?',
  );
  const insertTrack = db.prepare(
    `INSERT INTO playlist_tracks (playlist_id, position, title, author, uri, duration_ms)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const selectTracks = db.prepare(
    `SELECT title, author, uri, duration_ms FROM playlist_tracks
     WHERE playlist_id = ? ORDER BY position`,
  );
  const selectPlaylists = db.prepare(
    `SELECT p.id, p.name, count(t.position) AS track_count
     FROM playlists p LEFT JOIN playlist_tracks t ON t.playlist_id = p.id
     WHERE p.user_id = ? GROUP BY p.id ORDER BY p.name`,
  );
  const deleteOne = db.prepare(
    'DELETE FROM playlists WHERE user_id = ? AND name = ?',
  );
  const insertHistory = db.prepare(
    `INSERT INTO play_history (guild_id, title, author, uri, duration_ms, requester_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const pruneHistory = db.prepare(
    `DELETE FROM play_history WHERE guild_id = ? AND id NOT IN (
       SELECT id FROM play_history WHERE guild_id = ? ORDER BY id DESC LIMIT ?)`,
  );
  const selectHistory = db.prepare(
    `SELECT title, author, uri, duration_ms, requester_id, played_at
     FROM play_history WHERE guild_id = ? ORDER BY id DESC LIMIT ?`,
  );

  return {
    savePlaylist: (userId, name, tracks) => {
      db.exec('BEGIN');
      try {
        const existing = findPlaylist.get(userId, name) as
          { id: number } | undefined;
        const id =
          existing?.id ??
          Number(insertPlaylist.run(userId, name).lastInsertRowid);
        clearTracks.run(id);
        for (const [index, track] of tracks.entries()) {
          insertTrack.run(
            id,
            index,
            track.title,
            track.author,
            track.uri ?? null,
            track.durationMs,
          );
        }
        db.exec('COMMIT');
        return existing !== undefined;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },

    getPlaylist: (userId, name) => {
      const found = findPlaylist.get(userId, name) as
        { id: number; name: string } | undefined;
      if (!found) {
        return undefined;
      }

      return {
        id: found.id,
        name: found.name,
        tracks: (selectTracks.all(found.id) as unknown as TrackRow[]).map(
          toSaved,
        ),
      };
    },

    listPlaylists: userId =>
      (
        selectPlaylists.all(userId) as unknown as {
          id: number;
          name: string;
          track_count: number;
        }[]
      ).map((row): PlaylistSummary => ({
        id: row.id,
        name: row.name,
        trackCount: row.track_count,
      })),

    deletePlaylist: (userId, name) =>
      Number(deleteOne.run(userId, name).changes) > 0,

    addHistory: (guildId, track) => {
      insertHistory.run(
        guildId,
        track.title,
        track.author,
        track.uri ?? null,
        track.durationMs,
        track.requesterId ?? null,
      );
      pruneHistory.run(guildId, guildId, HISTORY_LIMIT);
    },

    recentHistory: (guildId, limit) =>
      (
        selectHistory.all(guildId, limit) as unknown as (TrackRow & {
          requester_id: string | null;
          played_at: string;
        })[]
      ).map((row): PlayedTrack => ({
        ...toSaved(row),
        requesterId: row.requester_id ?? undefined,
        playedAt: row.played_at,
      })),
  };
}
