import type { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { migrate, schemaVersion } from '../../../service/database/migrations';

/**
 * A database that is at version 0 and fails on the first migration.
 *
 * @returns The fake database and its `exec` mock.
 */
function failingDatabase() {
  const exec = vi.fn((sql: string) => {
    if (sql !== 'BEGIN' && sql !== 'ROLLBACK') {
      throw new Error('disk full');
    }
  });
  const db = {
    prepare: () => ({ get: () => ({ user_version: 0 }) }),
    exec,
  } as unknown as DatabaseSync;
  return { db, exec };
}

describe('migrate', () => {
  it('[ERROR] undoes a migration that fails and lets the error go through', () => {
    const { db, exec } = failingDatabase();

    expect(() => migrate(db)).toThrow('disk full');
    expect(exec).toHaveBeenCalledWith('ROLLBACK');
    expect(exec).not.toHaveBeenCalledWith('COMMIT');
  });
});

describe('schemaVersion', () => {
  it('[SUCCESS] counts a database that gives no version as a new one', () => {
    const db = {
      prepare: () => ({ get: () => undefined }),
    } as unknown as DatabaseSync;

    expect(schemaVersion(db)).toBe(0);
  });
});
