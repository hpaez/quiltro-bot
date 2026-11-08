import { getStatusReport } from '../integrations/status';
import { STATUS_SERVICES } from '../integrations/status';
import type {
  AffectedComponent,
  StatusReport,
  StatusService,
} from '../integrations/types/status.types';
import { ServiceHealth } from '../integrations/types/status.types';
import { NotFoundError } from '../helper/errors';
import { shorten } from '../helper/string';
import type {
  StatusEmbedData,
  StatusOverviewEmbedData,
} from './types/status.types';

const HEALTH_LABELS: Record<ServiceHealth, string> = {
  [ServiceHealth.Operational]: '🟢 Operativo',
  [ServiceHealth.Degraded]: '🟡 Con problemas',
  [ServiceHealth.Outage]: '🔴 Caído',
  [ServiceHealth.Maintenance]: '🔧 En mantenimiento',
  [ServiceHealth.Unknown]: '⚪ Sin datos',
};

/** From the most worrying state to the least; the first one found sets the overview. */
const WORST_FIRST: readonly ServiceHealth[] = [
  ServiceHealth.Outage,
  ServiceHealth.Degraded,
  ServiceHealth.Maintenance,
  ServiceHealth.Unknown,
  ServiceHealth.Operational,
];

/** Most affected parts or incidents listed, so the embed stays readable. */
const MAX_LISTED = 8;

/** Longest incident update shown; the full text is in the status page. */
const MAX_UPDATE_LENGTH = 200;

const STATUSPAGE_SOURCE = 'Fuente: página de estado oficial del servicio.';
const PROBE_SOURCE =
  'Este servicio no tiene una API de estado: solo compruebo que su sitio responda, así que un fallo parcial puede no verse.';
const UNKNOWN_NOTE =
  'No pude leer su página de estado. Eso no significa que esté caído: míralo directamente en el botón.';

/** Services the command offers. */
export const STATUS_CHOICES = STATUS_SERVICES.map(service => ({
  name: service.name,
  value: service.id,
}));

/**
 * Writes the lines that say what is wrong with a service.
 *
 * @param report - The report of the service.
 * @returns The lines, empty when there is nothing to add.
 */
function describeReport(report: StatusReport): string[] {
  const lines: string[] = [];

  if (report.health === ServiceHealth.Unknown) lines.push(UNKNOWN_NOTE);

  const describeComponent = (component: AffectedComponent) =>
    `• ${component.name}: ${HEALTH_LABELS[component.health]}`;
  lines.push(...report.components.slice(0, MAX_LISTED).map(describeComponent));
  if (report.components.length > MAX_LISTED) {
    lines.push(`• …y ${report.components.length - MAX_LISTED} más`);
  }

  for (const incident of report.incidents.slice(0, MAX_LISTED)) {
    lines.push(`⚠️ ${incident.name}`);
    if (incident.latestUpdate) {
      lines.push(`-# ${shorten(incident.latestUpdate, MAX_UPDATE_LENGTH)}`);
    }
  }
  if (report.responseMs !== undefined) {
    lines.push(`-# Respondió en ${report.responseMs} ms`);
  }
  return lines;
}

/**
 * Looks for a service by the value of the command option.
 *
 * @param id - The value the user chose.
 * @returns The service.
 * @throws {NotFoundError} When there is no such service.
 */
function findService(id: string): StatusService {
  const service = STATUS_SERVICES.find(candidate => candidate.id === id);
  if (!service) throw new NotFoundError('🤷 No conozco ese servicio.');
  return service;
}

/**
 * Checks one service.
 *
 * @param id - Which service (the value of the command option).
 * @returns What the embed shows.
 * @throws {NotFoundError} When there is no such service.
 */
export async function getServiceStatus(id: string): Promise<StatusEmbedData> {
  const service = findService(id);
  const report = await getStatusReport(service);

  return {
    title: `${service.emoji} ${service.name}`,
    health: report.health,
    label: HEALTH_LABELS[report.health],
    details: describeReport(report),
    pageUrl: service.pageUrl,
    source:
      service.source.kind === 'statuspage' ? STATUSPAGE_SOURCE : PROBE_SOURCE,
  };
}

/**
 * Checks every service at once.
 *
 * @returns What the overview embed shows.
 */
export async function getStatusOverview(): Promise<StatusOverviewEmbedData> {
  const reports = await Promise.all(
    STATUS_SERVICES.map(service => getStatusReport(service)),
  );

  const present = new Set(reports.map(report => report.health));
  return {
    health:
      WORST_FIRST.find(health => present.has(health)) ??
      ServiceHealth.Operational,
    lines: STATUS_SERVICES.map((service, index) => {
      const health = reports[index]?.health ?? ServiceHealth.Unknown;
      return `${service.emoji} **${service.name}** · ${HEALTH_LABELS[health]}`;
    }),
  };
}
