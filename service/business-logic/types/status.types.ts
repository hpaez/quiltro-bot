import type { ServiceHealth } from '../../integrations/types/status.types';

/** What the `/status` embed shows about one service. */
export interface StatusEmbedData {
  /** Name with its icon (`🤖 Claude`). */
  title: string;
  /** How well the service is working; it sets the color of the embed. */
  health: ServiceHealth;
  /** Health in words (`🟢 Operativo`). */
  label: string;
  /** Extra lines: affected parts, open incidents, response time. */
  details: string[];
  /** Page where the state of the service is followed. */
  pageUrl: string;
  /** Where the data comes from, and its limits. */
  source: string;
}

/** What the `/status` embed shows when no service is chosen. */
export interface StatusOverviewEmbedData {
  /** Worst health among the services; it sets the color. */
  health: ServiceHealth;
  /** One line per service (`🤖 **Claude** · 🟢 Operativo`). */
  lines: string[];
}
