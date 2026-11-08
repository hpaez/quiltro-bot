import { Resolver } from 'node:dns/promises';
import type { DnsRecords } from './types/domain.types';

const TIMEOUT_MS = 4000;

/**
 * Runs one DNS query; a record that does not exist (or a server that does not
 * answer) is just an empty list.
 *
 * @param query - The DNS call.
 * @returns The records, or an empty list.
 */
async function orEmpty<T>(query: Promise<T[]>): Promise<T[]> {
  try {
    return await query;
  } catch {
    return [];
  }
}

/**
 * Reads the DNS records of a domain.
 *
 * @param domain - The domain in ASCII form.
 * @returns The records of each kind.
 */
export async function lookupDns(domain: string): Promise<DnsRecords> {
  const resolver = new Resolver({ timeout: TIMEOUT_MS, tries: 1 });

  const [a, aaaa, cname, mx, ns, txt] = await Promise.all([
    orEmpty(resolver.resolve4(domain)),
    orEmpty(resolver.resolve6(domain)),
    orEmpty(resolver.resolveCname(domain)),
    orEmpty(resolver.resolveMx(domain)),
    orEmpty(resolver.resolveNs(domain)),
    orEmpty(resolver.resolveTxt(domain)),
  ]);

  return {
    a,
    aaaa,
    cname,
    mx: mx
      .sort((first, second) => first.priority - second.priority)
      .map(record => `${record.priority} ${record.exchange}`),
    ns: ns.map(name => name.toLowerCase()).sort(),
    // A long TXT comes in chunks that belong together.
    txt: txt.map(chunks => chunks.join('')),
  };
}
