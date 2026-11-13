import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  getSteamProfile,
  isSteamReference,
  parseSteamInput,
  parseSteamProfile,
} from '../../../service/integrations/steamcommunity';
import { SteamInputKind } from '../../../service/integrations/types/steamcommunity.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const PROFILE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><profile>
  <steamID64>76561197960287930</steamID64>
  <steamID><![CDATA[Rabscuttle]]></steamID>
  <avatarFull><![CDATA[https://avatars.steamstatic.com/full.jpg]]></avatarFull>
</profile>`;
const ERROR_XML =
  '<?xml version="1.0"?><response><error><![CDATA[The specified profile could not be found.]]></error></response>';

/** Makes Steam answer with `body` (or fail when it is an Error). */
function serve(body: unknown) {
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
});

describe('parseSteamInput', () => {
  it.each([
    ['an empty text', '   '],
    ['a text with spaces', 'el capo'],
    ['a link of another site', 'https://faceit.com/es/players/x?y=1'],
  ])('[ERROR] does not understand %s', (_name, text) => {
    expect(parseSteamInput(text)).toBeUndefined();
  });

  it('[SUCCESS] reads a SteamID64, alone or in a link', () => {
    expect(parseSteamInput(' 76561197960287930 ')).toEqual({
      kind: SteamInputKind.Id,
      value: '76561197960287930',
    });
    expect(
      parseSteamInput('https://steamcommunity.com/profiles/76561197960287930/'),
    ).toEqual({ kind: SteamInputKind.Id, value: '76561197960287930' });
  });

  it('[SUCCESS] reads a custom name, alone or in a link', () => {
    expect(parseSteamInput('https://steamcommunity.com/id/gabe_n/')).toEqual({
      kind: SteamInputKind.Vanity,
      value: 'gabe_n',
    });
    expect(parseSteamInput('gabe-n')).toEqual({
      kind: SteamInputKind.Vanity,
      value: 'gabe-n',
    });
  });
});

describe('isSteamReference', () => {
  it('[ERROR] does not take a plain nickname as Steam', () => {
    expect(isSteamReference('s1mple')).toBe(false);
  });

  it('[SUCCESS] takes a SteamID64 or a Steam link', () => {
    expect(isSteamReference('76561197960287930')).toBe(true);
    expect(isSteamReference('steamcommunity.com/id/x')).toBe(true);
  });
});

describe('parseSteamProfile', () => {
  it.each([
    ['an answer that is not text', { a: 1 }],
    ['XML without profile or error', '<profile></profile>'],
  ])('[ERROR] fails on %s', (_name, body) => {
    expect(() => parseSteamProfile(body)).toThrow();
  });

  it('[SUCCESS] says nothing when Steam does not know the profile', () => {
    expect(parseSteamProfile(ERROR_XML)).toBeUndefined();
  });

  it('[SUCCESS] reads the id, the name and the avatar, with or without CDATA', () => {
    expect(parseSteamProfile(PROFILE_XML)).toEqual({
      id: '76561197960287930',
      name: 'Rabscuttle',
      avatar: 'https://avatars.steamstatic.com/full.jpg',
      url: 'https://steamcommunity.com/profiles/76561197960287930',
    });
    expect(
      parseSteamProfile(
        '<profile><steamID64>1</steamID64><steamID> </steamID></profile>',
      ),
    ).toEqual({
      id: '1',
      name: undefined,
      avatar: undefined,
      url: 'https://steamcommunity.com/profiles/1',
    });
  });
});

describe('getSteamProfile', () => {
  it('[ERROR] fails with a friendly message when Steam fails', async () => {
    serve(new HttpError(502));

    await expect(
      getSteamProfile({ kind: SteamInputKind.Vanity, value: 'x' }),
    ).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('Steam') as unknown,
    });
  });

  it('[SUCCESS] asks for the XML of the profile by id or by custom name', async () => {
    const request = serve(PROFILE_XML);

    await getSteamProfile({
      kind: SteamInputKind.Id,
      value: '76561197960287930',
    });
    await getSteamProfile({ kind: SteamInputKind.Vanity, value: 'Gabe N' });

    expect(request.mock.calls.map(call => call[0])).toEqual([
      'https://steamcommunity.com/profiles/76561197960287930/',
      'https://steamcommunity.com/id/Gabe%20N/',
    ]);
    expect(request.mock.calls[0]?.[1]).toEqual({ params: { xml: 1 } });
  });
});
