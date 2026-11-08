import { domainToASCII, domainToUnicode } from 'node:url';
import { daysUntil, formatDate } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { lookupDomain } from '../integrations/domain';
import type {
  CertificateInfo,
  CertificateIssue,
  DnsRecords,
  DomainReport,
  RdapResult,
} from '../integrations/types/domain.types';
import type {
  DomainAlert,
  DomainEmbedData,
  DomainLinkEmbedData,
  DomainSectionEmbedData,
} from './types/domain.types';

const MAX_DOMAIN_LENGTH = 253;
/** Letters, digits and hyphens, not starting or ending with a hyphen. */
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
/** A real TLD: letters only, or the `xn--` form of an international one. */
const TLD = /^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;
/** Days left under which an expiration is a warning. */
const EXPIRY_WARNING_DAYS = 30;
/** Most lines shown for each kind of record, so the embed stays readable. */
const MAX_RECORDS = 4;
const MAX_NAMESERVERS = 6;
const MAX_STATUS = 3;
const MAX_LINE_LENGTH = 90;

const ICANN_LOOKUP = 'https://lookup.icann.org/en/lookup';
const NIC_CHILE = 'https://www.nic.cl/';

const CERTIFICATE_ISSUES: Record<CertificateIssue, string> = {
  'no-address': 'El dominio no apunta a ninguna IP, así que no hay sitio web.',
  'private-address':
    'Apunta a una dirección privada o reservada: no me conecto a esas.',
  'no-answer': 'Nada respondió con un certificado en el puerto 443.',
};

/**
 * Cleans what the user typed (a link, `www.`, a port...) into a domain name.
 *
 * @param input - Text typed by the user.
 * @returns The domain in ASCII form (`xn--` for accents).
 * @throws {UserError} When the text is not a valid domain name.
 */
export function normalizeDomain(input: string): string {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .split(/[/?#]/)[0]
    ?.split('@')
    .pop()
    ?.replace(/:\d+$/, '')
    .replace(/\.$/, '')
    .replace(/^www\./, '');

  const ascii = domainToASCII(host ?? '');
  const labels = ascii.split('.');
  const tld = labels[labels.length - 1] ?? '';

  const valid =
    ascii.length > 0 &&
    ascii.length <= MAX_DOMAIN_LENGTH &&
    labels.length >= 2 &&
    labels.every(label => LABEL.test(label)) &&
    TLD.test(tld);

  if (!valid) {
    throw new UserError(
      '🌐 Eso no parece un dominio. Escríbelo así: `ejemplo.com` (puedes pegar el link completo).',
    );
  }
  return ascii;
}

/**
 * Tells whether a domain has any DNS record at all.
 *
 * @param dns - The DNS records.
 * @returns `true` when at least one kind of record has entries.
 */
const hasDnsRecords = (dns: DnsRecords): boolean =>
  [dns.a, dns.aaaa, dns.cname, dns.mx, dns.ns, dns.txt].some(
    records => records.length > 0,
  );

/**
 * Says how far away a date is.
 *
 * @param iso - ISO timestamp.
 * @returns `14/08/2030 (en 1.376 días)` or `03/11/2026 (venció hace 4 días)`.
 */
function describeExpiry(iso: string): string {
  const days = daysUntil(iso);
  const date = formatDate(iso);
  if (days === undefined) return date;

  const plural = (count: number) => (count === 1 ? 'día' : 'días');
  if (days < 0) {
    return `${date} (venció hace ${(-days).toLocaleString('es-CL')} ${plural(-days)})`;
  }
  if (days === 0) return `${date} (vence hoy)`;
  return `${date} (en ${days.toLocaleString('es-CL')} ${plural(days)})`;
}

/**
 * Tells how worrying a date is.
 *
 * @param iso - ISO timestamp of an expiration.
 * @returns `critical` once it passed, `warning` when it is close, otherwise `ok`.
 */
function alertOf(iso: string | undefined): DomainAlert {
  const days = iso ? daysUntil(iso) : undefined;
  if (days === undefined) return 'unknown';
  if (days < 0) return 'critical';
  return days <= EXPIRY_WARNING_DAYS ? 'warning' : 'ok';
}

/**
 * Picks the most worrying alert.
 *
 * @param alerts - Alerts of the different parts.
 * @returns The worst one; `ok` when there are only `ok` and `unknown`.
 */
function worstAlert(alerts: DomainAlert[]): DomainAlert {
  for (const alert of ['critical', 'warning', 'ok'] as const) {
    if (alerts.includes(alert)) return alert;
  }
  return 'unknown';
}

/**
 * Cuts a long record (TXT records can be huge).
 *
 * @param text - The record.
 * @returns The record, ending in `…` when it was cut.
 */
const clip = (text: string): string =>
  text.length > MAX_LINE_LENGTH
    ? `${text.slice(0, MAX_LINE_LENGTH - 1)}…`
    : text;

/**
 * Lists the first records of a kind.
 *
 * @param label - Name of the record kind (`A`, `MX`...).
 * @param records - The records.
 * @returns One line per record, plus a line with how many are left out.
 */
function listRecords(label: string, records: string[]): string[] {
  const lines = records
    .slice(0, MAX_RECORDS)
    .map(record => `**${label}** \`${clip(record)}\``);
  if (records.length > MAX_RECORDS) {
    lines.push(`-# …y ${records.length - MAX_RECORDS} ${label} más`);
  }
  return lines;
}

/**
 * Writes the block with the registry data.
 *
 * @param rdap - What the registry answered.
 * @param hasDns - Whether the domain has any DNS record.
 * @returns The block and how worrying the expiration is.
 */
function buildRegistration(
  rdap: RdapResult,
  hasDns: boolean,
): { section: DomainSectionEmbedData; alert: DomainAlert } {
  const name = '📋 Registro';

  if (rdap.kind === 'unavailable') {
    return {
      section: {
        name,
        lines: [
          'No pude consultar el registro (algunas extensiones no tienen RDAP). Mira el botón para verlo en otra fuente.',
        ],
      },
      alert: 'unknown',
    };
  }
  if (rdap.kind === 'not-found') {
    return {
      section: {
        name,
        lines: [
          hasDns
            ? 'El registro no tiene este nombre. Si es un subdominio, prueba con el dominio principal (`ejemplo.com`).'
            : 'El registro no tiene este nombre.',
        ],
      },
      alert: 'unknown',
    };
  }

  const { info } = rdap;
  const lines: string[] = [];
  if (info.registrar) lines.push(`**Registrador** ${info.registrar}`);
  if (info.createdAt) lines.push(`**Creado** ${formatDate(info.createdAt)}`);
  if (info.expiresAt) lines.push(`**Vence** ${describeExpiry(info.expiresAt)}`);
  if (info.updatedAt) {
    lines.push(`**Actualizado** ${formatDate(info.updatedAt)}`);
  }
  if (info.status.length > 0) {
    lines.push(`-# ${info.status.slice(0, MAX_STATUS).join(' · ')}`);
  }

  return {
    section: {
      name,
      lines: lines.length > 0 ? lines : ['El registro no entrega más datos.'],
    },
    alert: alertOf(info.expiresAt),
  };
}

/**
 * Writes the DNS block.
 *
 * @param dns - The DNS records.
 * @returns The block.
 */
function buildDns(dns: DnsRecords): DomainSectionEmbedData {
  const lines = [
    ...listRecords('A', dns.a),
    ...listRecords('AAAA', dns.aaaa),
    ...listRecords('CNAME', dns.cname),
    ...listRecords('MX', dns.mx),
  ];
  if (dns.txt.length > 0) lines.push(`**TXT** ${dns.txt.length} registros`);

  return {
    name: '🧭 DNS',
    lines: lines.length > 0 ? lines : ['Sin registros.'],
  };
}

/**
 * Writes the block with the certificate of the website.
 *
 * @param certificate - The certificate, if any.
 * @param issue - Why there is none.
 * @returns The block and how worrying the certificate is.
 */
function buildCertificate(
  certificate: CertificateInfo | undefined,
  issue: CertificateIssue | undefined,
): { section: DomainSectionEmbedData; alert: DomainAlert } {
  const name = '🔒 Certificado TLS';

  if (!certificate) {
    return {
      section: {
        name,
        lines: [CERTIFICATE_ISSUES[issue ?? 'no-answer']],
      },
      alert: 'unknown',
    };
  }

  const lines = [
    certificate.trusted
      ? '**Estado** ✅ Válido'
      : `**Estado** ❌ No es de confianza (${certificate.problem ?? 'error'})`,
  ];
  if (certificate.issuer) lines.push(`**Emisor** ${certificate.issuer}`);
  lines.push(`**Vence** ${describeExpiry(certificate.validTo)}`);

  return {
    section: { name, lines },
    alert: certificate.trusted ? alertOf(certificate.validTo) : 'critical',
  };
}

/**
 * Builds the links to other places where the domain can be looked up.
 *
 * @param domain - The domain in ASCII form.
 * @returns The links.
 */
function buildLinks(domain: string): DomainLinkEmbedData[] {
  const links = [
    {
      label: 'ICANN Lookup',
      url: `${ICANN_LOOKUP}?name=${encodeURIComponent(domain)}`,
    },
  ];
  if (domain.endsWith('.cl')) {
    links.push({ label: 'NIC Chile', url: NIC_CHILE });
  }
  return links;
}

/**
 * Turns what was found into what the embed shows.
 *
 * @param report - The result of the lookup.
 * @returns The embed data.
 */
export function describeDomain(report: DomainReport): DomainEmbedData {
  const hasDns = hasDnsRecords(report.dns);
  const registration = buildRegistration(report.rdap, hasDns);
  const certificate = buildCertificate(
    report.certificate,
    report.certificateIssue,
  );

  const sections = [registration.section, buildDns(report.dns)];
  const nameservers =
    report.rdap.kind === 'found' && report.rdap.info.nameservers.length > 0
      ? report.rdap.info.nameservers
      : report.dns.ns;
  if (nameservers.length > 0) {
    sections.push({
      name: '🖧 Nameservers',
      lines: nameservers
        .slice(0, MAX_NAMESERVERS)
        .map(server => `\`${server}\``),
    });
  }
  sections.push(certificate.section);

  return {
    domain: domainToUnicode(report.domain) || report.domain,
    alert: worstAlert([registration.alert, certificate.alert]),
    sections,
    links: buildLinks(report.domain),
  };
}

/**
 * Looks a domain up (registry, DNS and certificate).
 *
 * @param input - What the user typed.
 * @returns What the embed shows.
 * @throws {UserError} When the text is not a domain.
 * @throws {NotFoundError} When the domain does not exist.
 */
export async function getDomainInfo(input: string): Promise<DomainEmbedData> {
  const domain = normalizeDomain(input);
  const report = await lookupDomain(domain);

  const hasDns = hasDnsRecords(report.dns);
  if (report.rdap.kind === 'not-found' && !hasDns) {
    throw new NotFoundError(
      `🔎 No encontré \`${domainToUnicode(domain) || domain}\`: puede no estar registrado o estar mal escrito.`,
    );
  }
  return describeDomain(report);
}
