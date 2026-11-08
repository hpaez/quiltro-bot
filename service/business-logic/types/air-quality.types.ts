/** Data of the air quality embeds, ready to show. */

/** One pollutant of the `/airquality` embed, every value already formatted as text. */
export interface AirQualityPollutantEmbedData {
  /** Name with the icon of its severity (`🟢 MP 2,5`). */
  title: string;
  /** Lines of the field: value with unit, status, kind of average. */
  value: string;
}

/** What the `/airquality` embed shows about a station. */
export interface AirQualityEmbedData {
  /** Commune of the station. */
  place: string;
  /** How the air is and which station says so; it also says how far it is when it is only nearby. */
  description: string;
  /** Color of the worst status (the one SINCA gives, or the one of the US AQI). */
  color: number;
  pollutants: AirQualityPollutantEmbedData[];
  /** Moment of the latest measurement, as a Discord timestamp. */
  measuredAt: string;
  /** Page of the station on SINCA; missing when the data comes from the backup model. */
  url?: string;
  /** Where the data comes from, and its limits. */
  source: string;
}
