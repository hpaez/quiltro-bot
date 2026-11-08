/*
 * Open-Meteo payloads (free weather API, no key). Only the fields Jarvis reads
 * are typed, with the names the API uses. `City` and `DailyWeather` are our own shapes.
 */

/** `GET geocoding-api.open-meteo.com/v1/search` */
export interface GeocodingResponse {
  /** Places that match the name; the field is missing when nothing matches. */
  results?: {
    /** Place name in the requested language. */
    name: string;
    /** Country name, when known. */
    country?: string;
    latitude: number;
    longitude: number;
  }[];
}

/** `GET api.open-meteo.com/v1/forecast` asking for one day; each list has one entry. */
export interface ForecastResponse {
  daily?: {
    /** WMO weather code of the day. */
    weather_code: number[];
    /** Highest temperature, in °C. */
    temperature_2m_max: number[];
    /** Lowest temperature, in °C. */
    temperature_2m_min: number[];
    /** Probability of precipitation, in percent (`null` when unknown). */
    precipitation_probability_max: (number | null)[];
    /** Highest sustained wind, in km/h. */
    wind_speed_10m_max: number[];
    /** Strongest gust, in km/h. */
    wind_gusts_10m_max: number[];
    /** Direction the wind comes from, in degrees. */
    wind_direction_10m_dominant: number[];
    /** Highest UV index of the day (`null` when unknown). */
    uv_index_max: (number | null)[];
  };
}

/** A city found by the geocoder. */
export interface City {
  /** City name. */
  name: string;
  /** Country name (empty when unknown). */
  country: string;
  latitude: number;
  longitude: number;
}

/** Today's weather in a city, in our own shape. */
export interface DailyWeather {
  /** Highest temperature, in °C. */
  temperatureMax: number;
  /** Lowest temperature, in °C. */
  temperatureMin: number;
  /** WMO weather code (0 clear sky, 61 rain, 95 thunderstorm...). */
  weatherCode: number;
  /** Sustained wind, in km/h. */
  windSpeed: number;
  /** Strongest gusts, in km/h. */
  windGust: number;
  /** Direction the wind comes from, in degrees. */
  windDirection: number;
  /** Probability of precipitation, in percent, when known. */
  precipitationProbability?: number;
  /** UV index, when known. */
  uvIndex?: number;
}

/** `GET air-quality-api.open-meteo.com/v1/air-quality` asking for the current values (times in GMT). */
export interface AirQualityResponse {
  current?: {
    /** Hour of the values, in GMT and without offset (`2026-11-07T22:00`). */
    time: string;
    /** Every pollutant is in µg/m³; the field is `null` when the model has no value. */
    pm2_5: number | null;
    pm10: number | null;
    ozone: number | null;
    nitrogen_dioxide: number | null;
    sulphur_dioxide: number | null;
    carbon_monoxide: number | null;
    /** US Air Quality Index (0-500). */
    us_aqi: number | null;
  };
}

/** Air quality the CAMS model estimates for a place, in our own shape (µg/m³). */
export interface ModelAirQuality {
  /** ISO date of the hour the values are for. */
  measuredAt: string;
  /** US Air Quality Index, when known. */
  usAqi?: number;
  pm25?: number;
  pm10?: number;
  ozone?: number;
  nitrogenDioxide?: number;
  sulphurDioxide?: number;
  carbonMonoxide?: number;
}
