import { Resolver } from 'node:dns/promises';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupDns } from '../../../service/integrations/dns';

afterEach(() => {
  vi.restoreAllMocks();
});

const answer = (overrides: Record<string, unknown> = {}) => {
  const records: Record<string, unknown> = {
    resolve4: ['203.0.113.10'],
    resolve6: ['2001:db8::1'],
    resolveCname: [],
    resolveMx: [
      { priority: 20, exchange: 'mail2.x.cl' },
      { priority: 10, exchange: 'mail1.x.cl' },
    ],
    resolveNs: ['NS2.X.CL', 'ns1.x.cl'],
    resolveTxt: [['v=spf1 ', 'include:x'], ['other']],
    ...overrides,
  };
  for (const [method, value] of Object.entries(records)) {
    vi.spyOn(Resolver.prototype, method as 'resolve4').mockImplementation(() =>
      value instanceof Error
        ? Promise.reject(value)
        : (Promise.resolve(value) as never),
    );
  }
};

describe('lookupDns', () => {
  it('[ERROR] treats a record that does not exist as an empty list', async () => {
    answer({
      resolve6: new Error('ENODATA'),
      resolveMx: new Error('ENOTFOUND'),
    });

    const dns = await lookupDns('x.cl');

    expect(dns.aaaa).toEqual([]);
    expect(dns.mx).toEqual([]);
    expect(dns.a).toEqual(['203.0.113.10']);
  });

  it('[ERROR] gives only empty lists when nothing answers', async () => {
    const failure = new Error('ETIMEOUT');
    answer({
      resolve4: failure,
      resolve6: failure,
      resolveCname: failure,
      resolveMx: failure,
      resolveNs: failure,
      resolveTxt: failure,
    });

    await expect(lookupDns('x.cl')).resolves.toEqual({
      a: [],
      aaaa: [],
      cname: [],
      mx: [],
      ns: [],
      txt: [],
    });
  });

  it('[SUCCESS] sorts the mail servers by priority and the nameservers by name', async () => {
    answer();

    const dns = await lookupDns('x.cl');

    expect(dns.mx).toEqual(['10 mail1.x.cl', '20 mail2.x.cl']);
    expect(dns.ns).toEqual(['ns1.x.cl', 'ns2.x.cl']);
  });

  it('[SUCCESS] joins the chunks of a long TXT record', async () => {
    answer();

    expect((await lookupDns('x.cl')).txt).toEqual([
      'v=spf1 include:x',
      'other',
    ]);
  });
});
