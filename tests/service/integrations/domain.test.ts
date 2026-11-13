import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Tls from '../../../service/integrations/tls';
import { lookupDns } from '../../../service/integrations/dns';
import { lookupDomain } from '../../../service/integrations/domain';
import { lookupRdap } from '../../../service/integrations/rdap';
import { readCertificate } from '../../../service/integrations/tls';
import { CertificateIssue } from '../../../service/integrations/types/domain.types';

vi.mock('../../../service/integrations/dns');
vi.mock('../../../service/integrations/rdap');
vi.mock('../../../service/integrations/tls', async importOriginal => ({
  ...(await importOriginal<typeof Tls>()),
  readCertificate: vi.fn(),
}));

const rdap = { kind: 'found' as const, info: { status: [], nameservers: [] } };
const records = (overrides: Record<string, string[]> = {}) => ({
  a: ['93.184.216.34'],
  aaaa: [],
  cname: [],
  mx: [],
  ns: [],
  txt: [],
  ...overrides,
});
const certificate = {
  issuer: 'Let’s Encrypt',
  validTo: '2027-01-01T00:00:00.000Z',
  trusted: true,
};

beforeEach(() => {
  vi.mocked(lookupRdap).mockResolvedValue(rdap);
  vi.mocked(lookupDns).mockResolvedValue(records());
  vi.mocked(readCertificate).mockResolvedValue(certificate);
});

describe('lookupDomain', () => {
  it('[ERROR] reports there is no address to read the certificate from', async () => {
    vi.mocked(lookupDns).mockResolvedValue(records({ a: [] }));

    await expect(lookupDomain('example.com')).resolves.toMatchObject({
      certificate: { kind: 'missing', issue: CertificateIssue.NoAddress },
    });
    expect(readCertificate).not.toHaveBeenCalled();
  });

  it.each([
    ['an IPv4', { a: ['10.0.0.1'] }],
    ['loopback', { a: ['127.0.0.1'] }],
    ['an IPv6', { a: [], aaaa: ['::1'] }],
    ['one of several', { a: ['93.184.216.34', '192.168.1.1'] }],
  ])('[ERROR] refuses to connect to a private address (%s)', async (_, dns) => {
    vi.mocked(lookupDns).mockResolvedValue(records(dns));

    await expect(lookupDomain('internal.example')).resolves.toMatchObject({
      certificate: { kind: 'missing', issue: CertificateIssue.PrivateAddress },
    });
    expect(readCertificate).not.toHaveBeenCalled();
  });

  it('[ERROR] reports that nothing answered when the certificate cannot be read', async () => {
    vi.mocked(readCertificate).mockResolvedValue(undefined);

    await expect(lookupDomain('example.com')).resolves.toMatchObject({
      certificate: { kind: 'missing', issue: CertificateIssue.NoAnswer },
    });
  });

  it('[SUCCESS] gives the registry, DNS and certificate of the domain', async () => {
    await expect(lookupDomain('example.com')).resolves.toEqual({
      domain: 'example.com',
      rdap,
      dns: records(),
      certificate: { kind: 'found', info: certificate },
    });
  });

  it('[SUCCESS] reads the certificate from the first address, asking for the name of the domain', async () => {
    vi.mocked(lookupDns).mockResolvedValue(
      records({ a: [], aaaa: ['2606:2800:220:1:248:1893:25c8:1946'] }),
    );

    await lookupDomain('example.com');

    expect(readCertificate).toHaveBeenCalledWith(
      '2606:2800:220:1:248:1893:25c8:1946',
      'example.com',
    );
  });

  it('[SUCCESS] asks the registry and DNS about the same domain', async () => {
    await lookupDomain('example.org');

    expect(lookupRdap).toHaveBeenCalledWith('example.org');
    expect(lookupDns).toHaveBeenCalledWith('example.org');
  });
});
