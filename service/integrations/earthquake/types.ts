/** Where the earthquakes come from. */
export const EarthquakeSource = {
  Usgs: 'usgs',
  Csn: 'csn',
} as const;

/** One of the values of {@link EarthquakeSource}. */
export type EarthquakeSource =
  (typeof EarthquakeSource)[keyof typeof EarthquakeSource];

/** An earthquake, as a source reports it. */
export interface Earthquake {
  /** Moment of the earthquake, ISO timestamp in UTC. */
  time: string;
  magnitude: number;
  /** Kind of magnitude (`Ml`, `mb`, `Mww`...), when the source says it. */
  magnitudeType?: string;
  /** Depth of the focus in kilometers, when the source says it. */
  depthKm?: number;
  /** Where it happened; the CSN list does not say it until the report of the event is read. */
  latitude?: number;
  longitude?: number;
  /**
   * Where it happened, in the words and language of the source
   * (`45 km SW of Valparaíso, Chile` or `54 km al O de Tongoy`).
   */
  reference: string;
  /** Page of the source with the details of the event. */
  url?: string;
}
