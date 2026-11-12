/** How well a service is working. */
export const ServiceHealth = {
  Operational: 'operational',
  Degraded: 'degraded',
  Outage: 'outage',
  Maintenance: 'maintenance',
  Unknown: 'unknown',
} as const;

/** One of the values of {@link ServiceHealth}. */
export type ServiceHealth = (typeof ServiceHealth)[keyof typeof ServiceHealth];

/** A part of a service (`API`, `Login`...) that is not working properly. */
export interface AffectedComponent {
  name: string;
  health: ServiceHealth;
}

/** An incident a service has open. */
export interface OpenIncident {
  name: string;
  /** Text of the latest update the service published about it, when there is one. */
  latestUpdate?: string;
}

/** What we found out about a service. */
export interface StatusReport {
  health: ServiceHealth;
  /** Parts that are not operational (only for services with a status page). */
  components: AffectedComponent[];
  /** Incidents the service has open (only for services with a status page). */
  incidents: OpenIncident[];
  /** How long the site took to answer (only for services we probe). */
  responseMs?: number;
}

/** Where the state of a service comes from. */
export type StatusSource =
  /** The service publishes an Atlassian Statuspage (`<apiUrl>/summary.json`). */
  | { kind: 'statuspage'; apiUrl: string }
  /** The service has no usable status page: we only check that its site answers. */
  | { kind: 'probe'; url: string };

/** A service the bot can check. */
export interface StatusService {
  /** Value of the command option. */
  id: string;
  /** Name shown to the user. */
  name: string;
  emoji: string;
  /** Page where people follow the state of the service. */
  pageUrl: string;
  source: StatusSource;
}

/** An entry of a Statuspage answer that has a text `name`. */
export type NamedRecord = Record<string, unknown> & {
  /** Name of the entry (a component, an incident...). */
  name: string;
};
