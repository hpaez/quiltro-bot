/*
 * SINCA (Sistema de Información Nacional de Calidad del Aire, Ministerio del Medio
 * Ambiente de Chile). It has no documented API: the map of its own site loads one JSON
 * with every station and its latest measurements, and that is what Jarvis reads.
 */

/** Pollutants the bot shows, with the code SINCA gives them. */
export const Pollutant = {
  Pm25: 'PM25',
  Pm10: 'PM10',
  Ozone: '0008',
  NitrogenDioxide: '0003',
  SulphurDioxide: '0001',
  CarbonMonoxide: '0004',
} as const;

/** One of the values of {@link Pollutant}. */
export type Pollutant = (typeof Pollutant)[keyof typeof Pollutant];

/** Latest measurement of one pollutant in a station. */
export interface Reading {
  pollutant: Pollutant;
  /** Value in {@link Reading.unit} (an average when {@link Reading.average} says so). */
  value: number;
  /** Unit as SINCA writes it, in plain text (`µg/m³N`). */
  unit: string;
  /** What the value is (`media móvil 24 h`, `concentración 1 h`). */
  average: string;
  /** Air quality index SINCA computes for particles (ICAP); missing for the gases. */
  index?: number;
  /** How good the air is, in SINCA's own words (`bueno`). */
  status: string;
  /** Severity of the status: 1 is the best, higher is worse. */
  statusCode: number;
  /** Color SINCA paints the status with (`0x2eae00`). */
  color: number;
  /** Hour of the measurement, as an ISO UTC date. */
  measuredAt: string;
}

/** A monitoring station with its latest measurements. */
export interface Station {
  /** Code SINCA uses in the address of the station (`D14`, `117`). */
  key: string;
  name: string;
  commune: string;
  region: string;
  /** Network the station belongs to (`Red MMA`). */
  network: string;
  latitude: number;
  longitude: number;
  /** Measurements that have a value; the station is left out when there are none. */
  readings: Reading[];
}
