/** A place found by the geocoder, as the API returns it. */
export interface GeocodingResult {
  /** Place name in the requested language. */
  name: string;
  /** Country name, when known. */
  country?: string;
  /** Latitude of the place, in degrees. */
  latitude: number;
  /** Longitude of the place, in degrees. */
  longitude: number;
}

/** `GET geocoding-api.open-meteo.com/v1/search` */
export interface GeocodingResponse {
  /** Places that match the name; the field is missing when nothing matches. */
  results?: GeocodingResult[];
}

/** Values of the forecast for each day; each list has one entry per day. */
export interface ForecastDaily {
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
}

/** `GET api.open-meteo.com/v1/forecast` asking for one day; each list has one entry. */
export interface ForecastResponse {
  /** Values of the day, one entry per list. */
  daily?: ForecastDaily;
}

/** A city found by the geocoder. */
export interface City {
  /** City name. */
  name: string;
  /** Country name (empty when unknown). */
  country: string;
  /** Latitude of the city, in degrees. */
  latitude: number;
  /** Longitude of the city, in degrees. */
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

/** Air quality of the current hour; each value is `null` when the model has none. */
export interface AirQualityCurrent {
  /** Hour of the values, in GMT and without offset (`2026-11-07T22:00`). */
  time: string;
  /** Fine particulate matter (PM2.5), in µg/m³. */
  pm2_5: number | null;
  /** Particulate matter (PM10), in µg/m³. */
  pm10: number | null;
  /** Ozone (O₃), in µg/m³. */
  ozone: number | null;
  /** Nitrogen dioxide (NO₂), in µg/m³. */
  nitrogen_dioxide: number | null;
  /** Sulphur dioxide (SO₂), in µg/m³. */
  sulphur_dioxide: number | null;
  /** Carbon monoxide (CO), in µg/m³. */
  carbon_monoxide: number | null;
  /** US Air Quality Index (0-500). */
  us_aqi: number | null;
}

/** `GET air-quality-api.open-meteo.com/v1/air-quality` asking for the current values (times in GMT). */
export interface AirQualityResponse {
  /** Values of the current hour. */
  current?: AirQualityCurrent;
}

/** Air quality the CAMS model estimates for a place, in our own shape (µg/m³). */
export interface ModelAirQuality {
  /** ISO date of the hour the values are for. */
  measuredAt: string;
  /** US Air Quality Index, when known. */
  usAqi?: number;
  /** Fine particulate matter (PM2.5), in µg/m³. */
  pm25?: number;
  /** Particulate matter (PM10), in µg/m³. */
  pm10?: number;
  /** Ozone (O₃), in µg/m³. */
  ozone?: number;
  /** Nitrogen dioxide (NO₂), in µg/m³. */
  nitrogenDioxide?: number;
  /** Sulphur dioxide (SO₂), in µg/m³. */
  sulphurDioxide?: number;
  /** Carbon monoxide (CO), in µg/m³. */
  carbonMonoxide?: number;
}
