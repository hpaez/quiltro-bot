import type { MessageKey } from '../../i18n/types/i18n.types';
import type { ModelAirQuality } from '../../integrations/types/open-meteo.types';

/** Data of the air quality embeds, ready to show. */

/** One pollutant of the `/airquality` embed, every value already formatted as text. */
export interface AirQualityPollutantEmbedData {
  /** Name of the pollutant (`MP 2,5`). */
  title: string;
  /** Its concentration with its unit, in bold. */
  value: string;
}

/** What the `/airquality` embed shows about a place. */
export interface AirQualityEmbedData {
  /** Place the estimate is for, as the geocoder names it. */
  place: string;
  /** How the air is, with its index. */
  description: string;
  /** Color of the level of the US AQI. */
  color: number;
  /** The pollutants the model knows for that place. */
  pollutants: AirQualityPollutantEmbedData[];
  /** Hour the values are for, as a Discord timestamp. */
  measuredAt: string;
  /** Where the data comes from, and its limits. */
  source: string;
}

/** How good or bad the air is, ready to show. */
export interface AirQualityLevel {
  /** Icon of the level, from best to worst. */
  icon: string;
  /** Name of the level. */
  label: string;
  /** Color of the level, for the side bar of the embed. */
  color: number;
}

/** A pollutant the bot shows, and where the model sends its value. */
export interface AirPollutant {
  /** Field of the model with its concentration. */
  key: Exclude<keyof ModelAirQuality, 'measuredAt' | 'usAqi'>;
  /** Key of the name shown to the user. */
  label: MessageKey;
}
