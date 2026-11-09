import { describe, expect, it } from 'vitest';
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
    ['GUILD_MEMBERS_INTENT', 'maybe'],
    ['AI_DAILY_LIMIT', '0'],
    ['API_PORT', '70000'],
    ['API_PUBLIC_URL', 'not-a-url'],
    ['WEB_ORIGIN', 'ftp://jarvis.test'],
  ])('[ERROR] rejects %s=%s', (name, value) => {
    expect(() => parseConfig({ ...required, [name]: value })).toThrow(name);
  });

  it.each([
    ['only the secret', { DISCORD_CLIENT_SECRET: 'secret' }],
    ['only the public address', { API_PUBLIC_URL: 'https://api.test' }],
    [
      'two of the three',
      { API_PUBLIC_URL: 'https://api.test', WEB_ORIGIN: 'https://web.test' },
    ],
  ])('[ERROR] refuses the settings of the web API with %s', (_, partial) => {
    expect(() => parseConfig({ ...required, ...partial })).toThrow(
      /go together/,
    );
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
      DATABASE_PATH: 'data/jarvis.db',
      BACKUP_DIR: 'data/backups',
      BACKUP_KEEP: 7,
      LAVALINK_PASSWORD: undefined,
      LAVALINK_HOST: 'localhost',
      LAVALINK_PORT: 2333,
      MUSIC_IDLE_MINUTES: 5,
      GUILD_MEMBERS_INTENT: false,
      TWITCH_CLIENT_ID: undefined,
      TWITCH_CLIENT_SECRET: undefined,
      BDO_BOSS_SCHEDULE_FILE: undefined,
      GEMINI_API_KEY: undefined,
      GEMINI_MODEL: 'gemini-flash-latest',
      AI_DAILY_LIMIT: 20,
      DISCORD_CLIENT_SECRET: undefined,
      API_PUBLIC_URL: undefined,
      WEB_ORIGIN: undefined,
      API_HOST: '127.0.0.1',
      API_PORT: 3000,
      LOG_LEVEL: 'info',
    });
  });

  it('[SUCCESS] keeps only the origin of the addresses of the web API', () => {
    const config = parseConfig({
      ...required,
      DISCORD_CLIENT_SECRET: 'secret',
      API_PUBLIC_URL: 'https://api.test/',
      WEB_ORIGIN: 'https://jarvis.test/dashboard',
    });

    expect(config).toMatchObject({
      API_PUBLIC_URL: 'https://api.test',
      WEB_ORIGIN: 'https://jarvis.test',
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

  it.each([
    ['true', true],
    ['1', true],
    ['false', false],
    ['0', false],
    ['', false],
  ])('[SUCCESS] reads GUILD_MEMBERS_INTENT=%s as %s', (value, expected) => {
    expect(
      parseConfig({ ...required, GUILD_MEMBERS_INTENT: value })
        .GUILD_MEMBERS_INTENT,
    ).toBe(expected);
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
      DISCORD_CLIENT_SECRET: '<DISCORD_CLIENT_SECRET>',
      API_PUBLIC_URL: '<API_PUBLIC_URL>',
      WEB_ORIGIN: '<WEB_ORIGIN>',
    });

    expect(config.GIPHY_API_KEY).toBeUndefined();
    expect(config.LAVALINK_PASSWORD).toBeUndefined();
    expect(config.AI_DAILY_LIMIT).toBe(20);
    expect(config.API_PUBLIC_URL).toBeUndefined();
  });

  it('[SUCCESS] keeps a value that only looks like a placeholder', () => {
    expect(
      parseConfig({ ...required, GIPHY_API_KEY: '<not a placeholder>' })
        .GIPHY_API_KEY,
    ).toBe('<not a placeholder>');
  });
});
