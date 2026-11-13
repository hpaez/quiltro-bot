import { lookupDns } from './dns';
import { lookupRdap } from './rdap';
import { isPublicAddress, readCertificate } from './tls';
import type { DomainReport, DnsRecords } from './types/domain.types';
import type { AddressChoice } from './types/domain.types';
import { CertificateIssue } from './types/domain.types';

/**
 * Finds out which address to read the certificate from.
 *
 * @param dns - The DNS records of the domain.
 * @returns The address to connect to, or why none can be used.
 */
function pickAddress(dns: DnsRecords): AddressChoice {
  const addresses = [...dns.a, ...dns.aaaa];
  const [first] = addresses;
  if (first === undefined) {
    return { issue: CertificateIssue.NoAddress };
  }
  if (!addresses.every(isPublicAddress)) {
    return { issue: CertificateIssue.PrivateAddress };
  }
  return { address: first };
}

/**
 * Looks a domain up: registry (RDAP), DNS and the certificate of its website.
 * Never throws: each part that fails is reported as missing.
 *
 * @param domain - The domain in ASCII form.
 * @returns What was found.
 */
export async function lookupDomain(domain: string): Promise<DomainReport> {
  const [rdap, dns] = await Promise.all([
    lookupRdap(domain),
    lookupDns(domain),
  ]);

  const target = pickAddress(dns);
  if ('issue' in target) {
    return {
      domain,
      rdap,
      dns,
      certificate: { kind: 'missing', issue: target.issue },
    };
  }

  const info = await readCertificate(target.address, domain);
  return {
    domain,
    rdap,
    dns,
    certificate: info
      ? { kind: 'found', info }
      : { kind: 'missing', issue: CertificateIssue.NoAnswer },
  };
}
