/** Couriers the bot can look a shipment up in. */
export const Carrier = {
  BlueExpress: 'bluex',
} as const;

/** One of the values of {@link Carrier}. */
export type Carrier = (typeof Carrier)[keyof typeof Carrier];

/** One step of the journey of a shipment, in the order the courier lists them. */
export interface ShipmentStage {
  /** Name the courier gives the step (`En tránsito`). */
  title: string;
  /** What the courier says about the step, in its own words. */
  message?: string;
  /** Whether the shipment is in this step right now. */
  isActive: boolean;
  /** Whether something went wrong in this step (a failed delivery, for instance). */
  isException: boolean;
}

/** A movement of the shipment. */
export interface ShipmentEvent {
  /** Moment of the movement, ISO timestamp in UTC. */
  time: string;
  /** What happened (`En reparto`). */
  title: string;
  /** Where it happened (a city or a branch), when the courier says it. */
  location?: string;
}

/**
 * A shipment as a courier reports it. It never carries data of the people
 * involved (names, addresses, phones): the courier hides them and we do not read them.
 */
export interface Shipment {
  carrier: Carrier;
  /** The tracking code the user asked for. */
  code: string;
  /** The steps of the journey; exactly one is active. */
  stages: ShipmentStage[];
  /** Day the courier promises to deliver, as `2026-04-09`. */
  promiseDate?: string;
  /** Moment of the last movement, ISO timestamp in UTC. */
  lastMovement?: string;
  /** Kind of service as the courier names it (`PRIORITY`). */
  serviceType?: string;
  /** Movements that have a name, newest first. */
  events: ShipmentEvent[];
  /** Page of the courier where the shipment can be followed. */
  url: string;
}
