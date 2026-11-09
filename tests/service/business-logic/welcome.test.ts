import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearWelcome,
  DEFAULT_WELCOME_MESSAGE,
  getWelcomeSettings,
  MAX_WELCOME_LENGTH,
  planWelcome,
  renderWelcome,
  updateWelcomeSettings,
} from '../../../service/business-logic/welcome';
import { UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const GUILD = 'guild-1';

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('updateWelcomeSettings', () => {
  it('[ERROR] refuses a message that is too long', () => {
    expect(() =>
      updateWelcomeSettings(GUILD, {
        message: 'a'.repeat(MAX_WELCOME_LENGTH + 1),
      }),
    ).toThrow(UserError);
  });

  it('[SUCCESS] starts with the default message and nothing else', () => {
    expect(getWelcomeSettings(GUILD)).toEqual({
      channelId: undefined,
      message: DEFAULT_WELCOME_MESSAGE,
      roleId: undefined,
    });
  });

  it('[SUCCESS] saves the channel, the message and the role', () => {
    const settings = updateWelcomeSettings(GUILD, {
      channelId: 'chan-1',
      message: '  Hola {user}  ',
      roleId: 'role-1',
    });

    expect(settings).toEqual({
      channelId: 'chan-1',
      message: 'Hola {user}',
      roleId: 'role-1',
    });
  });

  it('[SUCCESS] changes only what it is told, and null removes a setting', () => {
    updateWelcomeSettings(GUILD, {
      channelId: 'chan-1',
      message: 'Hola',
      roleId: 'role-1',
    });

    const settings = updateWelcomeSettings(GUILD, {
      roleId: null,
      message: null,
    });

    expect(settings).toEqual({
      channelId: 'chan-1',
      message: DEFAULT_WELCOME_MESSAGE,
      roleId: undefined,
    });
  });

  it('[SUCCESS] forgets everything', () => {
    updateWelcomeSettings(GUILD, { channelId: 'chan-1', roleId: 'role-1' });

    clearWelcome(GUILD);

    expect(getWelcomeSettings(GUILD).channelId).toBeUndefined();
    expect(getWelcomeSettings(GUILD).roleId).toBeUndefined();
  });
});

describe('renderWelcome', () => {
  it('[SUCCESS] puts the values in every place they appear', () => {
    expect(
      renderWelcome('{user} bienvenido a {server}, somos {count}. {user}!', {
        user: '<@1>',
        server: 'Casa',
        count: 42,
      }),
    ).toBe('<@1> bienvenido a Casa, somos 42. <@1>!');
  });
});

describe('planWelcome', () => {
  const member = { userId: '7', serverName: 'Casa', memberCount: 10 };

  it('[ERROR] does nothing when the server set up nothing', () => {
    expect(planWelcome(GUILD, member)).toBeUndefined();
  });

  it('[SUCCESS] greets in the channel', () => {
    updateWelcomeSettings(GUILD, {
      channelId: 'chan-1',
      message: 'Hola {user}',
    });

    expect(planWelcome(GUILD, member)).toEqual({
      channelId: 'chan-1',
      text: 'Hola <@7>',
      roleId: undefined,
    });
  });

  it('[SUCCESS] only gives the role when there is no channel', () => {
    updateWelcomeSettings(GUILD, { roleId: 'role-1' });

    expect(planWelcome(GUILD, member)).toEqual({
      channelId: undefined,
      text: undefined,
      roleId: 'role-1',
    });
  });
});
