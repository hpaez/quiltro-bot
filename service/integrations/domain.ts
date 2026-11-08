import { lookupDns } from './dns';
import { lookupRdap } from './rdap';
import { isPublicAddress, readCertificate } from './tls';
import type {
  CertificateIssue,
  DomainReport,
  DnsRecords,
} from './types/domain.types';

/**
 * Finds out which address to read the certificate from.
 *
 * @param dns - The DNS records of the domain.
 * @returns The address to connect to, or why none can be used.
 */
function pickAddress(
  dns: DnsRecords,
): { address: string } | { issue: CertificateIssue } {
  const addresses = [...dns.a, ...dns.aaaa];
  const [first] = addresses;
  if (first === undefined) return { issue: 'no-address' };
  // One private address is enough to refuse: the name could be a way to reach our network.
  if (!addresses.every(isPublicAddress)) return { issue: 'private-address' };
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
    return { domain, rdap, dns, certificateIssue: target.issue };
  }

  const certificate = await readCertificate(target.address, domain);
  return certificate
    ? { domain, rdap, dns, certificate }
    : { domain, rdap, dns, certificateIssue: 'no-answer' };
}
