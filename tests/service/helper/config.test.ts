import type * as Fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { parseConfig } from '../../../service/helper/config';

const required = { DISCORD_TOKEN: 'secret-token', DISCORD_CLIENT_ID: '123' };

describe('parseConfig', () => {
  it('[ERROR] lists the names of what is missing', () => {
    expect(() => parseConfig({})).toThrow(/DISCORD_TOKEN/);
    expect(() => parseConfig({ DISCORD_TOKEN: 'x' })).toThrow(
      /DISCORD_CLIENT_ID/,
    );
    expect(() => parseConfig({ ...required, DISCORD_TOKEN: '' })).toThrow(
      /DISCORD_TOKEN/,
    );
  });

  it.each([
    ['LOG_LEVEL', 'loud'],
    ['BACKUP_KEEP', '0'],
    ['BACKUP_KEEP', 'many'],
    ['BACKUP_KEEP', '2.5'],
    ['AI_DAILY_LIMIT', '0'],
  ])('[ERROR] rejects %s=%s', (name, value) => {
    expect(() => parseConfig({ ...required, [name]: value })).toThrow(name);
  });

  it('[ERROR] never puts the values in the error, they may be secrets', () => {
    try {
      parseConfig({ ...required, LOG_LEVEL: 'loud' });
      expect.unreachable('it should have thrown');
    } catch (error) {
      expect((error as Error).message).not.toContain('secret-token');
      expect((error as Error).message).not.toContain('loud');
    }
  });

  it('[SUCCESS] fills in the defaults', () => {
    expect(parseConfig(required)).toEqual({
      DISCORD_TOKEN: 'secret-token',
      DISCORD_CLIENT_ID: '123',
      HENRIKDEV_API_KEY: undefined,
      GIPHY_API_KEY: undefined,
      BATTLENET_CLIENT_ID: undefined,
      BATTLENET_CLIENT_SECRET: undefined,
      FACEIT_API_KEY: undefined,
      LEETIFY_API_KEY: undefined,
      DATABASE_PATH: 'data/jarvis.db',
      BACKUP_DIR: 'data/backups',
      BACKUP_KEEP: 7,
      LAVALINK_PASSWORD: undefined,
      LAVALINK_HOST: 'localhost',
      LAVALINK_PORT: 2333,
      MUSIC_IDLE_MINUTES: 5,
      GEMINI_API_KEY: undefined,
      GEMINI_MODEL: 'gemini-flash-latest',
      AI_DAILY_LIMIT: 20,
      LOG_LEVEL: 'info',
    });
  });

  it('[SUCCESS] reads what is set', () => {
    const config = parseConfig({
      ...required,
      HENRIKDEV_API_KEY: 'key',
      DATABASE_PATH: '/db/x.db',
      BACKUP_KEEP: '3',
      LOG_LEVEL: 'debug',
    });

    expect(config).toMatchObject({
      HENRIKDEV_API_KEY: 'key',
      DATABASE_PATH: '/db/x.db',
      BACKUP_KEEP: 3,
      LOG_LEVEL: 'debug',
    });
  });

  it('[SUCCESS] counts a variable left empty as not set', () => {
    const config = parseConfig({
      ...required,
      GIPHY_API_KEY: '',
      BACKUP_KEEP: '',
    });

    expect(config.GIPHY_API_KEY).toBeUndefined();
    expect(config.BACKUP_KEEP).toBe(7);
  });

  it('[SUCCESS] counts a <PLACEHOLDER> of .env.example as not set', () => {
    const config = parseConfig({
      ...required,
      GIPHY_API_KEY: '<GIPHY_API_KEY>',
      LAVALINK_PASSWORD: '<LAVALINK_PASSWORD>',
      AI_DAILY_LIMIT: '<AI_DAILY_LIMIT>',
    });

    expect(config.GIPHY_API_KEY).toBeUndefined();
    expect(config.LAVALINK_PASSWORD).toBeUndefined();
    expect(config.AI_DAILY_LIMIT).toBe(20);
  });

  it('[SUCCESS] keeps a value that only looks like a placeholder', () => {
    expect(
      parseConfig({ ...required, GIPHY_API_KEY: '<not a placeholder>' })
        .GIPHY_API_KEY,
    ).toBe('<not a placeholder>');
  });
});

describe('config', () => {
  it('[SUCCESS] loads the .env file when there is one', async () => {
    vi.resetModules();
    vi.doMock('node:fs', async importOriginal => ({
      ...(await importOriginal<typeof Fs>()),
      existsSync: () => true,
    }));
    const load = vi.spyOn(process, 'loadEnvFile').mockReturnValue(undefined);

    await import('../../../service/helper/config.js');

    expect(load).toHaveBeenCalledOnce();
    vi.doUnmock('node:fs');
  });
});
