/** Data of the tracking embeds, ready to show. */

/** How a shipment is doing; it sets the color of the `/tracking` embed. */
export enum ShipmentHealth {
  Moving = 'moving',
  Delivered = 'delivered',
  Exception = 'exception',
}

/** What the `/tracking` embed shows about a shipment. */
export interface TrackingEmbedData {
  /** Courier with its icon (`📦 Blue Express`). */
  carrier: string;
  /** The tracking code. */
  code: string;
  /** Current step (`En reparto`). */
  status: string;
  /** What the courier says about the current step. */
  message?: string;
  /** How the shipment is doing; it sets the color of the embed. */
  health: ShipmentHealth;
  /** One line per step of the journey, marking the ones done and the current one. */
  stages: string;
  /** Day the courier promises to deliver (`09/04/2026`); not shown once delivered. */
  promised?: string;
  /** Moment of the last movement, as a Discord timestamp. */
  lastMovement?: string;
  /** Kind of service (`Priority`). */
  service?: string;
  /** Latest movements, one line each; empty when the courier lists none. */
  events: string[];
  /** Page of the courier where the shipment is followed. */
  url: string;
  /** Where the data comes from, and its limits. */
  source: string;
}
