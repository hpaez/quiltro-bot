import { describe, expect, it, vi } from 'vitest';
import { HttpError, http } from '../../../service/helper/http';
import { lookupRdap, parseRdap } from '../../../service/integrations/rdap';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const answer = {
  objectClassName: 'domain',
  status: ['client transfer prohibited', 7, 'ok'],
  nameservers: [{ ldhName: 'NS1.Example.CL' }, { ldhName: 5 }, 'x', null],
  entities: [
    {
      roles: ['registrant'],
      vcardArray: ['vcard', [['fn', {}, 'text', 'Owner']]],
    },
    {
      roles: ['registrar'],
      vcardArray: [
        'vcard',
        [
          ['version', {}, 'text', '4.0'],
          ['fn', {}, 'text', '  NIC Chile  '],
        ],
      ],
    },
  ],
  events: [
    { eventAction: 'registration', eventDate: '2010-05-01T00:00:00Z' },
    { eventAction: 'expiration', eventDate: '2030-08-14T00:00:00Z' },
    { eventAction: 'last changed', eventDate: '2026-01-02T00:00:00Z' },
    { eventAction: 'transfer', eventDate: '2020-01-01T00:00:00Z' },
    { eventAction: 'expiration' },
    'junk',
  ],
};

describe('parseRdap', () => {
  it.each([
    ['null', null],
    ['text', 'domain'],
    ['another kind of object', { objectClassName: 'nameserver' }],
  ])('[ERROR] rejects %s', (_, raw) => {
    expect(() => parseRdap(raw)).toThrow('unexpected answer');
  });

  it('[ERROR] copes with a domain that has almost nothing', () => {
    expect(parseRdap({ objectClassName: 'domain' })).toEqual({
      registrar: undefined,
      status: [],
      nameservers: [],
    });
  });

  it('[ERROR] has no registrar when the entities are not what is expected', () => {
    expect(
      parseRdap({ objectClassName: 'domain', entities: 'x' }).registrar,
    ).toBeUndefined();
    expect(
      parseRdap({
        objectClassName: 'domain',
        entities: [
          { roles: ['registrar'], vcardArray: 'bad' },
          {
            roles: ['registrar'],
            vcardArray: ['vcard', [['fn', {}, 'text', '  ']]],
          },
          3,
        ],
      }).registrar,
    ).toBeUndefined();
  });

  it('[SUCCESS] reads the registrar, dates, status and lowercase nameservers', () => {
    expect(parseRdap(answer)).toEqual({
      registrar: 'NIC Chile',
      status: ['client transfer prohibited', 'ok'],
      nameservers: ['ns1.example.cl'],
      createdAt: '2010-05-01T00:00:00Z',
      expiresAt: '2030-08-14T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    });
  });
});

describe('lookupRdap', () => {
  it('[ERROR] says the domain was not found on a 404', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(404));

    await expect(lookupRdap('nope.cl')).resolves.toEqual({ kind: 'not-found' });
  });

  it('[ERROR] says it is unavailable on any other failure, without throwing', async () => {
    vi.spyOn(http, 'get').mockRejectedValue(new HttpError(500));
    await expect(lookupRdap('a.cl')).resolves.toEqual({ kind: 'unavailable' });

    vi.spyOn(http, 'get').mockRejectedValue(new TypeError('fetch failed'));
    await expect(lookupRdap('a.cl')).resolves.toEqual({ kind: 'unavailable' });
  });

  it('[ERROR] says it is unavailable when the answer is not RDAP', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: '<html>',
      status: 200,
      headers: new Headers(),
    });

    await expect(lookupRdap('a.cl')).resolves.toEqual({ kind: 'unavailable' });
  });

  it('[SUCCESS] asks the redirector for the encoded domain and parses the answer', async () => {
    vi.spyOn(http, 'get').mockResolvedValue({
      data: answer,
      status: 200,
      headers: new Headers(),
    });

    const result = await lookupRdap('xn--and-6ma2c.cl');

    expect(http.get).toHaveBeenCalledWith(
      'https://rdap.org/domain/xn--and-6ma2c.cl',
      { headers: { accept: 'application/rdap+json' } },
    );
    expect(result.kind).toBe('found');
  });
});
