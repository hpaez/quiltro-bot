import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { UserError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  getWowCharacter,
  getWowCharacterMedia,
  getWowRealms,
  isBattlenetConfigured,
  parseCharacter,
} from '../../../service/integrations/battlenet';
import {
  WowFaction,
  WowRegion,
  WowVersion,
} from '../../../service/integrations/types/battlenet.types';
import { Language, useLanguage } from '../../support/i18n';

const settings = vi.hoisted(() => ({
  BATTLENET_CLIENT_ID: 'client-id',
  BATTLENET_CLIENT_SECRET: 'client-secret',
}));

vi.mock('../../../service/helper/config', () => ({ config: settings }));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const retail = {
  version: WowVersion.Retail,
  region: WowRegion.Us,
  name: 'cheeklord',
  realm: 'area-52',
};
const forever = {
  version: WowVersion.Forever,
  region: WowRegion.Us,
  name: 'erlyn-farthing',
};

const profile = {
  name: 'Cheeklord',
  level: 90,
  faction: { type: 'ALLIANCE', name: 'Alianza' },
  race: { id: 3, name: 'Enano' },
  character_class: { id: 1, name: 'Guerrero' },
  active_spec: { id: 71, name: 'Armas' },
  realm: { name: 'Area 52', slug: 'area-52' },
  guild: { name: 'Los Pericos' },
  achievement_points: 29965,
  last_login_timestamp: 1794500000000,
  average_item_level: 280,
  equipped_item_level: 278,
};

/** Makes the token request answer with `token` (or fail when it is an Error). */
function serveToken(
  token: unknown = { access_token: 'tok', expires_in: 86399 },
) {
  return vi
    .spyOn(http, 'postForm')
    .mockImplementation(() =>
      token instanceof Error
        ? Promise.reject(token)
        : Promise.resolve({ data: token, status: 200, headers: new Headers() }),
    );
}

/** Makes every API request answer with `body` (or fail when it is an Error). */
function serveApi(body: unknown) {
  return vi
    .spyOn(http, 'get')
    .mockImplementation(() =>
      body instanceof Error
        ? Promise.reject(body)
        : Promise.resolve({ data: body, status: 200, headers: new Headers() }),
    );
}

beforeEach(() => {
  clearCache();
  settings.BATTLENET_CLIENT_ID = 'client-id';
  settings.BATTLENET_CLIENT_SECRET = 'client-secret';
});

useLanguage(Language.SpanishLatam);

describe('isBattlenetConfigured', () => {
  it('[ERROR] is false when the secret is missing', () => {
    settings.BATTLENET_CLIENT_SECRET = '';

    expect(isBattlenetConfigured()).toBe(false);
  });

  it('[SUCCESS] is true with both values', () => {
    expect(isBattlenetConfigured()).toBe(true);
  });
});

describe('getWowCharacter', () => {
  it('[ERROR] says the command is not configured without asking Blizzard', () => {
    settings.BATTLENET_CLIENT_ID = '';
    const token = serveToken();

    expect(() => getWowCharacter(retail)).toThrow(UserError);
    expect(token).not.toHaveBeenCalled();
  });

  it('[ERROR] fails with a friendly message when Blizzard gives no token', async () => {
    serveToken({ error: 'invalid_client' });
    serveApi(profile);

    await expect(getWowCharacter(retail)).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('Blizzard') as unknown,
    });
  });

  it('[ERROR] fails with a friendly message when the API fails', async () => {
    serveToken();
    serveApi(new HttpError(500));

    await expect(getWowCharacter(retail)).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] answers nothing when Blizzard does not know the character', async () => {
    serveToken();
    serveApi(new HttpError(404));

    await expect(getWowCharacter(retail)).resolves.toBeUndefined();
  });

  it('[SUCCESS] asks for a retail character with its realm, namespace and token', async () => {
    const token = serveToken();
    const request = serveApi(profile);

    const character = await getWowCharacter(retail);

    expect(character).toEqual({
      name: 'Cheeklord',
      level: 90,
      race: 'Enano',
      className: 'Guerrero',
      classId: 1,
      spec: 'Armas',
      faction: WowFaction.Alliance,
      factionName: 'Alianza',
      guild: 'Los Pericos',
      realm: 'Area 52',
      itemLevel: 278,
      achievementPoints: 29965,
      lastLogin: 1794500000000,
    });
    expect(request).toHaveBeenCalledWith(
      'https://us.api.blizzard.com/profile/wow/character/area-52/cheeklord',
      {
        params: { namespace: 'profile-us', locale: 'es_MX' },
        headers: { authorization: 'Bearer tok' },
      },
    );
    expect(token).toHaveBeenCalledWith(
      'https://oauth.battle.net/token',
      { grant_type: 'client_credentials' },
      {
        headers: {
          authorization: `Basic ${Buffer.from('client-id:client-secret').toString('base64')}`,
        },
      },
    );
  });

  it('[SUCCESS] asks for a Forever character by name and surname, without realm', async () => {
    serveToken();
    const request = serveApi({
      name: 'Erlyn',
      surname: 'Farthing',
      level: 42,
      ruleset: { name: 'Normal' },
    });

    const character = await getWowCharacter({
      ...forever,
      region: WowRegion.Eu,
    });

    expect(character).toMatchObject({
      name: 'Erlyn Farthing',
      level: 42,
      realm: 'Normal',
    });
    expect(request).toHaveBeenCalledWith(
      'https://eu.api.blizzard.com/profile/wow/character/erlyn-farthing',
      expect.objectContaining({
        params: { namespace: 'profile-forever-eu', locale: 'es_MX' },
      }),
    );
  });

  it('[SUCCESS] reuses the token and the character for several calls', async () => {
    const token = serveToken();
    const request = serveApi(profile);

    await getWowCharacter(retail);
    await getWowCharacter(retail);
    await getWowCharacter({ ...retail, name: 'otro' });

    expect(token).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe('parseCharacter', () => {
  it('[ERROR] leaves out what the profile does not send or does not know', () => {
    expect(
      parseCharacter(
        { faction: { type: 'NEUTRAL' }, ruleset: 'Hardcore' },
        'x',
      ),
    ).toEqual({
      name: 'x',
      level: undefined,
      race: undefined,
      className: undefined,
      classId: undefined,
      spec: undefined,
      faction: undefined,
      factionName: undefined,
      guild: undefined,
      realm: 'Hardcore',
      itemLevel: undefined,
      achievementPoints: undefined,
      lastLogin: undefined,
    });
  });

  it('[SUCCESS] uses the average item level when the equipped one is missing', () => {
    expect(
      parseCharacter({ name: 'A', average_item_level: 250 }, 'x').itemLevel,
    ).toBe(250);
  });
});

describe('getWowCharacterMedia', () => {
  it('[ERROR] says the command is not configured', () => {
    settings.BATTLENET_CLIENT_SECRET = '';

    expect(() => getWowCharacterMedia(retail)).toThrow(UserError);
  });

  it('[SUCCESS] has no pictures when Blizzard has none', async () => {
    serveToken();
    serveApi(new HttpError(404));

    await expect(getWowCharacterMedia(forever)).resolves.toEqual({
      avatar: undefined,
      inset: undefined,
    });
  });

  it('[SUCCESS] reads the avatar and the wide picture', async () => {
    serveToken();
    const request = serveApi({
      assets: [
        { key: 'avatar', value: 'https://render/avatar.jpg' },
        { key: 'inset', value: 'https://render/inset.jpg' },
        { key: 'main-raw', value: 'https://render/main.png' },
      ],
    });

    await expect(getWowCharacterMedia(retail)).resolves.toEqual({
      avatar: 'https://render/avatar.jpg',
      inset: 'https://render/inset.jpg',
    });
    expect(request.mock.calls[0]?.[0]).toBe(
      'https://us.api.blizzard.com/profile/wow/character/area-52/cheeklord/character-media',
    );
  });
});

describe('getWowRealms', () => {
  it('[ERROR] says the command is not configured', () => {
    settings.BATTLENET_CLIENT_ID = '';

    expect(() => getWowRealms(WowRegion.Us)).toThrow(UserError);
  });

  it('[ERROR] fails with a friendly message when the list does not come', async () => {
    serveToken();
    serveApi({ realms: 'nope' });

    await expect(getWowRealms(WowRegion.Us)).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] lists the realms in order, skipping the incomplete ones', async () => {
    serveToken();
    const request = serveApi({
      realms: [
        { name: 'Ragnaros', slug: 'ragnaros' },
        { name: "Quel'Thalas", slug: 'quelthalas' },
        { name: 'Sin slug' },
      ],
    });

    await expect(getWowRealms(WowRegion.Us)).resolves.toEqual([
      { name: "Quel'Thalas", slug: 'quelthalas' },
      { name: 'Ragnaros', slug: 'ragnaros' },
    ]);
    expect(request).toHaveBeenCalledWith(
      'https://us.api.blizzard.com/data/wow/realm/index',
      expect.objectContaining({
        params: { namespace: 'dynamic-us', locale: 'es_MX' },
      }),
    );
  });
});
