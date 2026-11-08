import { isRecord } from '../helper/guards';
import { describeHttpError, http, HttpError } from '../helper/http';
import { logger } from '../helper/logger';
import type { RdapInfo, RdapResult } from './types/domain.types';

/** Public redirector: it sends each query to the registry of the domain's TLD. */
const RDAP_URL = 'https://rdap.org/domain';
const EVENT_KEYS = {
  'registration': 'createdAt',
  'expiration': 'expiresAt',
  'last changed': 'updatedAt',
} as const;

/**
 * Keeps the text entries of a list.
 *
 * @param list - Anything the registry sent.
 * @returns The strings of the list.
 */
const strings = (list: unknown): string[] =>
  Array.isArray(list)
    ? list.filter((item): item is string => typeof item === 'string')
    : [];

/**
 * Reads the name of the registrar from the entities of the answer.
 *
 * @param entities - The `entities` field.
 * @returns The registrar's name (the `fn` of its vCard), if present.
 */
function readRegistrar(entities: unknown): string | undefined {
  if (!Array.isArray(entities)) return undefined;

  for (const entity of entities) {
    if (!isRecord(entity) || !strings(entity.roles).includes('registrar')) {
      continue;
    }
    const card = entity.vcardArray;
    const fields = Array.isArray(card) && Array.isArray(card[1]) ? card[1] : [];

    for (const field of fields as unknown[]) {
      if (Array.isArray(field) && field[0] === 'fn') {
        const name: unknown = field[3];
        if (typeof name === 'string' && name.trim()) return name.trim();
      }
    }
  }
  return undefined;
}

/**
 * Turns an RDAP answer into the fields we show.
 *
 * @param raw - The parsed JSON.
 * @returns The domain info.
 * @throws {Error} When the answer is not an RDAP domain object.
 */
export function parseRdap(raw: unknown): RdapInfo {
  if (!isRecord(raw) || raw.objectClassName !== 'domain') {
    throw new Error('unexpected answer');
  }

  const info: RdapInfo = {
    registrar: readRegistrar(raw.entities),
    status: strings(raw.status),
    nameservers: Array.isArray(raw.nameservers)
      ? raw.nameservers
          .map(server => (isRecord(server) ? server.ldhName : undefined))
          .filter((name): name is string => typeof name === 'string')
          .map(name => name.toLowerCase())
      : [],
  };

  for (const event of Array.isArray(raw.events) ? raw.events : []) {
    if (!isRecord(event)) continue;
    const { eventAction, eventDate } = event;
    if (typeof eventAction !== 'string' || typeof eventDate !== 'string') {
      continue;
    }
    const key = (EVENT_KEYS as Record<string, keyof RdapInfo | undefined>)[
      eventAction
    ];
    if (key === 'createdAt' || key === 'expiresAt' || key === 'updatedAt') {
      info[key] = eventDate;
    }
  }
  return info;
}

/**
 * Asks the registry about a domain. Never throws: registries are uneven
 * (some TLDs have no RDAP), so a failure only means there is no registry data.
 *
 * @param domain - The domain in ASCII form.
 * @returns The registry data, or why there is none.
 */
export async function lookupRdap(domain: string): Promise<RdapResult> {
  try {
    const { data } = await http.get<unknown>(
      `${RDAP_URL}/${encodeURIComponent(domain)}`,
      { headers: { accept: 'application/rdap+json' } },
    );
    return { kind: 'found', info: parseRdap(data) };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      return { kind: 'not-found' };
    }
    logger.error('RDAP lookup failed:', describeHttpError(error));
    return { kind: 'unavailable' };
  }
}
