/** Where the earthquakes come from. */
export enum EarthquakeSource {
  Usgs = 'usgs',
  Csn = 'csn',
}

/** An earthquake, as a source reports it. */
export interface Earthquake {
  /** Moment of the earthquake, ISO timestamp in UTC. */
  time: string;
  /** Magnitude of the earthquake. */
  magnitude: number;
  /** Kind of magnitude (`Ml`, `mb`, `Mww`...), when the source says it. */
  magnitudeType?: string;
  /** Depth of the focus in kilometers, when the source says it. */
  depthKm?: number;
  /** Where it happened; the CSN list does not say it until the report of the event is read. */
  latitude?: number;
  /** Longitude of the epicenter, in degrees. */
  longitude?: number;
  /**
   * Where it happened, in the words and language of the source
   * (`45 km SW of Valparaíso, Chile` or `54 km al O de Tongoy`).
   */
  reference: string;
  /** Page of the source with the details of the event. */
  url?: string;
}
