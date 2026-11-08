import { cached } from '../helper/cache';
import { isRecord } from '../helper/guards';
import { describeHttpError, http } from '../helper/http';
import { logger } from '../helper/logger';
import type {
  AffectedComponent,
  OpenIncident,
  StatusReport,
  StatusService,
} from './types/status.types';
import { ServiceHealth } from './types/status.types';

/** An outage is news within minutes, but asking every second would be rude. */
const CACHE_TTL_MS = 60_000;
/** Statuspage indicators of the whole service. */
const INDICATOR_HEALTH: Record<string, ServiceHealth> = {
  none: ServiceHealth.Operational,
  minor: ServiceHealth.Degraded,
  major: ServiceHealth.Outage,
  critical: ServiceHealth.Outage,
};
/** Statuspage states of one component. */
const COMPONENT_HEALTH = new Map<string, ServiceHealth>([
  ['operational', ServiceHealth.Operational],
  ['degraded_performance', ServiceHealth.Degraded],
  ['partial_outage', ServiceHealth.Degraded],
  ['major_outage', ServiceHealth.Outage],
  ['under_maintenance', ServiceHealth.Maintenance],
]);
const MAINTENANCE_IN_PROGRESS = 'in_progress';

/**
 * Reads the names of the entries of a list of the answer that have a text `name`.
 *
 * @param list - The list as the API sent it (anything).
 * @returns The records of the list that have a `name`.
 */
const namedRecords = (
  list: unknown,
): (Record<string, unknown> & { name: string })[] =>
  Array.isArray(list)
    ? list.filter(
        (item): item is Record<string, unknown> & { name: string } =>
          isRecord(item) && typeof item.name === 'string',
      )
    : [];

/**
 * Reads one incident. Statuspage lists its updates newest first.
 *
 * @param incident - The incident as the API sent it.
 * @returns The incident, with its latest update when it has one.
 */
function parseIncident(
  incident: Record<string, unknown> & { name: string },
): OpenIncident {
  const updates = Array.isArray(incident.incident_updates)
    ? (incident.incident_updates as unknown[])
    : [];
  const latest = updates.find(isRecord);
  const body = latest?.body;

  return {
    name: incident.name,
    latestUpdate:
      typeof body === 'string' && body.trim() ? body.trim() : undefined,
  };
}

/**
 * Turns the answer of a Statuspage into a report.
 *
 * @param raw - The parsed `summary.json`.
 * @returns The report, with only the parts that are not working properly.
 * @throws {Error} When the answer does not look like a Statuspage summary.
 */
export function parseStatuspage(raw: unknown): StatusReport {
  if (!isRecord(raw) || !isRecord(raw.status)) {
    throw new Error('unexpected answer');
  }

  const indicator = raw.status.indicator;
  const health =
    typeof indicator === 'string' ? INDICATOR_HEALTH[indicator] : undefined;
  if (!health) throw new Error('unknown indicator');

  const components = namedRecords(raw.components)
    // Groups only gather other components; their own state repeats theirs.
    .filter(component => component.group !== true)
    .map((component): AffectedComponent => {
      const status = component.status;
      return {
        name: component.name,
        health:
          (typeof status === 'string'
            ? COMPONENT_HEALTH.get(status)
            : undefined) ?? ServiceHealth.Unknown,
      };
    })
    .filter(component => component.health !== ServiceHealth.Operational);

  const inMaintenance = namedRecords(raw.scheduled_maintenances).some(
    maintenance => maintenance.status === MAINTENANCE_IN_PROGRESS,
  );

  return {
    // The indicator ignores maintenance, so it is only shown when nothing worse happens.
    health:
      health === ServiceHealth.Operational && inMaintenance
        ? ServiceHealth.Maintenance
        : health,
    components,
    incidents: namedRecords(raw.incidents).map(parseIncident),
  };
}

/**
 * Checks a service that publishes a Statuspage.
 *
 * @param apiUrl - Base address of its API (`https://status.example.com/api/v2`).
 * @returns The report.
 * @throws {Error} When the request fails or the answer is not a Statuspage summary.
 */
async function checkStatuspage(apiUrl: string): Promise<StatusReport> {
  const { data } = await http.get<unknown>(`${apiUrl}/summary.json`);
  return parseStatuspage(data);
}

/**
 * Checks a service by opening its website: any answer that is not a server
 * error means the front door is up.
 *
 * @param url - Page to open.
 * @returns The report.
 */
async function checkProbe(url: string): Promise<StatusReport> {
  const { status, elapsedMs } = await http.probe(url);
  const answers = status !== undefined && status < 500;

  return {
    health: answers ? ServiceHealth.Operational : ServiceHealth.Outage,
    components: [],
    incidents: [],
    responseMs: answers ? elapsedMs : undefined,
  };
}

/**
 * Finds out how a service is doing. Never throws: when its status page cannot
 * be read the service is reported as unknown, which is not the same as down.
 *
 * @param service - The service to check.
 * @returns The report.
 */
async function loadReport(service: StatusService): Promise<StatusReport> {
  try {
    return service.source.kind === 'statuspage'
      ? await checkStatuspage(service.source.apiUrl)
      : await checkProbe(service.source.url);
  } catch (error) {
    logger.error(`Status of ${service.id} failed:`, describeHttpError(error));
    return { health: ServiceHealth.Unknown, components: [], incidents: [] };
  }
}

/**
 * Gets the state of a service. The answer is kept for a minute so several
 * people asking at once (during an outage) share one request.
 *
 * @param service - The service to check.
 * @returns The report; `Unknown` health when it could not be read.
 */
export const getStatusReport = (
  service: StatusService,
): Promise<StatusReport> =>
  cached(`status:${service.id}`, CACHE_TTL_MS, () => loadReport(service));

/** Services `/status` can check; the command options are built from this list. */
export const STATUS_SERVICES: readonly StatusService[] = [
  {
    id: 'claude',
    name: 'Claude',
    emoji: '🤖',
    pageUrl: 'https://status.claude.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://status.anthropic.com/api/v2',
    },
  },
  {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    emoji: '🧠',
    pageUrl: 'https://status.openai.com',
    source: { kind: 'statuspage', apiUrl: 'https://status.openai.com/api/v2' },
  },
  {
    id: 'discord',
    name: 'Discord',
    emoji: '💬',
    pageUrl: 'https://discordstatus.com',
    source: { kind: 'statuspage', apiUrl: 'https://discordstatus.com/api/v2' },
  },
  {
    id: 'github',
    name: 'GitHub',
    emoji: '🐙',
    pageUrl: 'https://www.githubstatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.githubstatus.com/api/v2',
    },
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    emoji: '☁️',
    pageUrl: 'https://www.cloudflarestatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.cloudflarestatus.com/api/v2',
    },
  },
  {
    id: 'vercel',
    name: 'Vercel',
    emoji: '▲',
    pageUrl: 'https://www.vercel-status.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.vercel-status.com/api/v2',
    },
  },
  {
    id: 'netlify',
    name: 'Netlify',
    emoji: '🌐',
    pageUrl: 'https://www.netlifystatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.netlifystatus.com/api/v2',
    },
  },
  {
    id: 'npm',
    name: 'npm',
    emoji: '📦',
    pageUrl: 'https://status.npmjs.org',
    source: { kind: 'statuspage', apiUrl: 'https://status.npmjs.org/api/v2' },
  },
  {
    id: 'bitbucket',
    name: 'Bitbucket',
    emoji: '🪣',
    pageUrl: 'https://bitbucket.status.atlassian.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://bqlf8qjztdtr.statuspage.io/api/v2',
    },
  },
  {
    id: 'steam',
    name: 'Steam',
    emoji: '🎮',
    pageUrl: 'https://steamstat.us',
    source: { kind: 'probe', url: 'https://store.steampowered.com/' },
  },
  {
    id: 'aws',
    name: 'AWS',
    emoji: '🟧',
    pageUrl: 'https://health.aws.amazon.com/health/status',
    source: { kind: 'probe', url: 'https://aws.amazon.com/' },
  },
  {
    id: 'google',
    name: 'Google',
    emoji: '🔎',
    pageUrl: 'https://www.google.com/appsstatus/dashboard/',
    source: { kind: 'probe', url: 'https://www.google.com/generate_204' },
  },
  {
    id: 'facebook',
    name: 'Facebook',
    emoji: '👍',
    pageUrl: 'https://metastatus.com',
    source: { kind: 'probe', url: 'https://www.facebook.com/' },
  },
];
