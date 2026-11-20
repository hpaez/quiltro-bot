import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  describeDomain,
  getDomainInfo,
  normalizeDomain,
} from '../../../service/business-logic/domain';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { lookupDomain } from '../../../service/integrations/domain';
import type {
  DnsRecords,
  DomainReport,
} from '../../../service/integrations/types/domain.types';
import { CertificateIssue } from '../../../service/integrations/types/domain.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/domain', () => ({
  lookupDomain: vi.fn(),
}));

const emptyDns: DnsRecords = {
  a: [],
  aaaa: [],
  cname: [],
  mx: [],
  ns: [],
  txt: [],
};

const report = (overrides: Partial<DomainReport> = {}): DomainReport => ({
  domain: 'ejemplo.cl',
  rdap: { kind: 'unavailable' },
  dns: { ...emptyDns, a: ['203.0.113.10'] },
  certificate: { kind: 'missing', issue: CertificateIssue.NoAnswer },
  ...overrides,
});

const section = (data: ReturnType<typeof describeDomain>, name: string) =>
  data.sections.find(candidate => candidate.name.includes(name));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-08T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

useLanguage(Language.SpanishLatam);

describe('normalizeDomain', () => {
  it.each([
    '',
    'hello',
    'not a domain',
    'http://',
    '-bad-.com',
    'exa_mple.com',
    'ejemplo.c',
    'ejemplo.123',
    `${'a'.repeat(64)}.com`,
    `${'a.'.repeat(130)}com`,
  ])('[ERROR] rejects "%s"', input => {
    expect(() => normalizeDomain(input)).toThrow(UserError);
  });

  it.each([
    ['ejemplo.com', 'ejemplo.com'],
    ['  EJEMPLO.COM  ', 'ejemplo.com'],
    ['https://www.ejemplo.com/ruta?x=1#y', 'ejemplo.com'],
    ['http://user:pass@ejemplo.com:8080/', 'ejemplo.com'],
    ['www.ejemplo.com.', 'ejemplo.com'],
    ['sub.ejemplo.co.uk', 'sub.ejemplo.co.uk'],
    ['ñandú.cl', 'xn--and-6ma2c.cl'],
  ])('[SUCCESS] cleans "%s" into %s', (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });
});

describe('describeDomain', () => {
  it('[ERROR] says the registry could not be consulted', () => {
    const data = describeDomain(report());

    expect(section(data, 'Registro')?.lines[0]).toContain(
      'No pude consultar el registro',
    );
    expect(data.alert).toBe('unknown');
  });

  it('[ERROR] suggests the main domain when the registry does not know a name that has DNS', () => {
    const data = describeDomain(report({ rdap: { kind: 'not-found' } }));

    expect(section(data, 'Registro')?.lines[0]).toContain('subdominio');
  });

  it('[ERROR] does not suggest anything when there is no DNS either', () => {
    const data = describeDomain(
      report({ rdap: { kind: 'not-found' }, dns: emptyDns }),
    );

    expect(section(data, 'Registro')?.lines).toEqual([
      'El registro no tiene este nombre.',
    ]);
  });

  it('[ERROR] says the registry gave no data when the record is empty', () => {
    const data = describeDomain(
      report({
        rdap: { kind: 'found', info: { status: [], nameservers: [] } },
      }),
    );

    expect(section(data, 'Registro')?.lines).toEqual([
      'El registro no entrega más datos.',
    ]);
    expect(data.alert).toBe('unknown');
  });

  it.each([
    ['unreachable certificate', CertificateIssue.NoAnswer, 'puerto 443'],
    ['no IP', CertificateIssue.NoAddress, 'no apunta a ninguna IP'],
    ['private IP', CertificateIssue.PrivateAddress, 'privada o reservada'],
  ] as const)(
    '[ERROR] explains why there is no certificate (%s)',
    (_, issue, text) => {
      const data = describeDomain(
        report({ certificate: { kind: 'missing', issue } }),
      );

      expect(section(data, 'Certificado')?.lines[0]).toContain(text);
    },
  );

  it('[ERROR] is critical when the certificate is not trusted', () => {
    const data = describeDomain(
      report({
        certificate: {
          kind: 'found',
          info: {
            trusted: false,
            problem: 'CERT_HAS_EXPIRED',
            validTo: '2030-01-01T00:00:00Z',
          },
        },
      }),
    );

    expect(section(data, 'Certificado')?.lines[0]).toContain(
      'No es de confianza (CERT_HAS_EXPIRED)',
    );
    expect(data.alert).toBe('critical');
  });

  it('[ERROR] says the certificate is not trusted even when the reason is unknown', () => {
    const data = describeDomain(
      report({
        certificate: {
          kind: 'found',
          info: { trusted: false, validTo: '2030-01-01T00:00:00Z' },
        },
      }),
    );

    expect(section(data, 'Certificado')?.lines[0]).toContain(
      'No es de confianza (error)',
    );
  });

  it('[ERROR] is critical once the domain has expired, and says since when', () => {
    const data = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            expiresAt: '2026-11-03T00:00:00Z',
            status: [],
            nameservers: [],
          },
        },
      }),
    );

    expect(section(data, 'Registro')?.lines).toContain(
      '**Vence** 03-11-2026 (venció hace 6 días)',
    );
    expect(data.alert).toBe('critical');
  });

  it('[ERROR] warns when the expiration is less than 30 days away', () => {
    const data = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            expiresAt: '2026-11-20T12:00:00Z',
            status: [],
            nameservers: [],
          },
        },
      }),
    );

    expect(section(data, 'Registro')?.lines).toContain(
      '**Vence** 20-11-2026 (en 12 días)',
    );
    expect(data.alert).toBe('warning');
  });

  it('[ERROR] says "vence hoy" and uses the singular for one day', () => {
    const today = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            expiresAt: '2026-11-08T18:00:00Z',
            status: [],
            nameservers: [],
          },
        },
      }),
    );
    const tomorrow = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            expiresAt: '2026-11-09T12:00:00Z',
            status: [],
            nameservers: [],
          },
        },
      }),
    );

    expect(section(today, 'Registro')?.lines[0]).toContain('(vence hoy)');
    expect(section(tomorrow, 'Registro')?.lines[0]).toContain('(en 1 día)');
  });

  it('[ERROR] writes only the date when the expiration is not a date', () => {
    const data = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: { expiresAt: 'soon', status: [], nameservers: [] },
        },
      }),
    );

    expect(data.alert).toBe('unknown');
  });

  it('[SUCCESS] shows the registry data and is fine when the expiration is far', () => {
    const data = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            registrar: 'NIC Chile',
            createdAt: '2010-05-01T00:00:00Z',
            expiresAt: '2030-08-14T00:00:00Z',
            updatedAt: '2026-01-02T00:00:00Z',
            status: ['a', 'b', 'c', 'd'],
            nameservers: ['ns1.ejemplo.cl', 'ns2.ejemplo.cl'],
          },
        },
        certificate: {
          kind: 'found',
          info: {
            trusted: true,
            issuer: "Let's Encrypt",
            validTo: '2027-02-01T00:00:00Z',
          },
        },
      }),
    );

    expect(section(data, 'Registro')?.lines).toEqual([
      '**Registrador** NIC Chile',
      '**Creado** 01-05-2010',
      expect.stringMatching(/^\*\*Vence\*\* 14-08-2030 \(en [\d.]+ días\)$/),
      '**Actualizado** 02-01-2026',
      '-# a · b · c',
    ]);
    expect(section(data, 'Certificado')?.lines).toEqual([
      '**Estado** ✅ Válido',
      "**Emisor** Let's Encrypt",
      expect.stringMatching(/^\*\*Vence\*\* 01-02-2027 \(en \d+ días\)$/),
    ]);
    expect(section(data, 'Nameservers')?.lines).toEqual([
      '`ns1.ejemplo.cl`',
      '`ns2.ejemplo.cl`',
    ]);
    expect(data.alert).toBe('ok');
  });

  it('[SUCCESS] takes the worst alert of the registry and the certificate', () => {
    const data = describeDomain(
      report({
        rdap: {
          kind: 'found',
          info: {
            expiresAt: '2030-08-14T00:00:00Z',
            status: [],
            nameservers: [],
          },
        },
        certificate: {
          kind: 'found',
          info: { trusted: true, validTo: '2026-11-10T00:00:00Z' },
        },
      }),
    );

    expect(data.alert).toBe('warning');
  });

  it('[SUCCESS] lists the DNS records, cutting long ones and counting the rest', () => {
    const data = describeDomain(
      report({
        dns: {
          ...emptyDns,
          a: ['1.1.1.1', '1.1.1.2', '1.1.1.3', '1.1.1.4', '1.1.1.5', '1.1.1.6'],
          aaaa: ['2001:db8::1'],
          cname: ['otro.ejemplo.cl'],
          mx: ['10 mail.ejemplo.cl'],
          txt: ['x'.repeat(200), 'v=spf1'],
        },
      }),
    );

    const lines = section(data, 'DNS')?.lines ?? [];
    expect(lines).toContain('**A** `1.1.1.4`');
    expect(lines).not.toContain('**A** `1.1.1.5`');
    expect(lines).toContain('-# …y 2 A más');
    expect(lines).toContain('**MX** `10 mail.ejemplo.cl`');
    expect(lines).toContain('**TXT** 2 registros');
  });

  it('[SUCCESS] says there are no records when the domain has none', () => {
    const data = describeDomain(report({ dns: emptyDns }));

    expect(section(data, 'DNS')?.lines).toEqual(['Sin registros.']);
    expect(section(data, 'Nameservers')).toBeUndefined();
  });

  it('[SUCCESS] cuts a long TXT-like record to one line', () => {
    const data = describeDomain(
      report({ dns: { ...emptyDns, cname: ['y'.repeat(200)] } }),
    );

    const line = section(data, 'DNS')?.lines[0] ?? '';
    expect(line).toContain('…');
    expect(line.length).toBeLessThan(120);
  });

  it('[SUCCESS] falls back to the nameservers of the DNS when the registry gives none', () => {
    const data = describeDomain(
      report({ dns: { ...emptyDns, ns: ['ns.dns.cl'] } }),
    );

    expect(section(data, 'Nameservers')?.lines).toEqual(['`ns.dns.cl`']);
  });

  it('[SUCCESS] shows at most six nameservers', () => {
    const data = describeDomain(
      report({
        dns: {
          ...emptyDns,
          ns: Array.from({ length: 9 }, (_, index) => `ns${index}.x.cl`),
        },
      }),
    );

    expect(section(data, 'Nameservers')?.lines).toHaveLength(6);
  });

  it('[SUCCESS] links to ICANN, and to NIC Chile for .cl domains only', () => {
    const cl = describeDomain(report({ domain: 'ejemplo.cl' }));
    const com = describeDomain(report({ domain: 'ejemplo.com' }));

    expect(cl.links.map(link => link.label)).toEqual([
      'ICANN Lookup',
      'NIC Chile',
    ]);
    expect(cl.links[0]?.url).toContain('name=ejemplo.cl');
    expect(com.links.map(link => link.label)).toEqual(['ICANN Lookup']);
  });

  it('[SUCCESS] shows an international name with its accents', () => {
    const data = describeDomain(report({ domain: 'xn--and-6ma2c.cl' }));

    expect(data.domain).toBe('ñandú.cl');
  });

  it('[SUCCESS] keeps the ASCII name when it cannot be shown with accents', () => {
    const data = describeDomain(report({ domain: 'xn--a.com' }));

    expect(data.domain).toBe('xn--a.com');
  });
});

describe('getDomainInfo', () => {
  it('[ERROR] rejects what is not a domain without looking anything up', async () => {
    await expect(getDomainInfo('hello')).rejects.toBeInstanceOf(UserError);
    expect(lookupDomain).not.toHaveBeenCalled();
  });

  it('[ERROR] says the domain was not found when there is no registry entry nor DNS', async () => {
    vi.mocked(lookupDomain).mockResolvedValue(
      report({ rdap: { kind: 'not-found' }, dns: emptyDns }),
    );

    await expect(getDomainInfo('ejemplo.cl')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] looks up the clean domain and describes the result', async () => {
    vi.mocked(lookupDomain).mockResolvedValue(report());

    const data = await getDomainInfo('https://www.Ejemplo.cl/ruta');

    expect(lookupDomain).toHaveBeenCalledWith('ejemplo.cl');
    expect(data.domain).toBe('ejemplo.cl');
  });

  it('[SUCCESS] still answers when the registry does not know it but DNS does', async () => {
    vi.mocked(lookupDomain).mockResolvedValue(
      report({ rdap: { kind: 'not-found' } }),
    );

    await expect(getDomainInfo('sub.ejemplo.cl')).resolves.toBeDefined();
  });
});
