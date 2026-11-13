/** How well a service is working. */
export enum ServiceHealth {
  Operational = 'operational',
  Degraded = 'degraded',
  Outage = 'outage',
  Maintenance = 'maintenance',
  Unknown = 'unknown',
}

/** A part of a service (`API`, `Login`...) that is not working properly. */
export interface AffectedComponent {
  /** Name of the part (`API`). */
  name: string;
  /** How well that part is working. */
  health: ServiceHealth;
}

/** An incident a service has open. */
export interface OpenIncident {
  /** Name of the incident. */
  name: string;
  /** Text of the latest update the service published about it, when there is one. */
  latestUpdate?: string;
}

/** What we found out about a service. */
export interface StatusReport {
  /** How well the service is working overall. */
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
  | {
      /** The service publishes an Atlassian Statuspage (`<apiUrl>/summary.json`). */
      kind: 'statuspage';
      /** Base URL of the Statuspage API. */
      apiUrl: string;
    }
  | {
      /** The service has no usable status page: we only check that its site answers. */
      kind: 'probe';
      /** Page that is checked. */
      url: string;
    };

/** A service the bot can check. */
export interface StatusService {
  /** Value of the command option. */
  id: string;
  /** Name shown to the user. */
  name: string;
  /** Emoji representing the service. */
  emoji: string;
  /** Page where people follow the state of the service. */
  pageUrl: string;
  /** Source of the service's status information. */
  source: StatusSource;
}

/** An entry of a Statuspage answer that has a text `name`. */
export type NamedRecord = Record<string, unknown> & {
  /** Name of the entry (a component, an incident...). */
  name: string;
};
