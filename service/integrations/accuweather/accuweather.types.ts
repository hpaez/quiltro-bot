/*
 * AccuWeather payloads. Only the fields Jarvis reads are typed, with the
 * names the API uses (PascalCase). `City` and `DailyWeather` are our own shapes.
 */

/** A value with its unit, as AccuWeather sends measurements. */
interface Measure {
  /** Numeric value. */
  Value: number;
  /** Unit of the value (`C`, `km/h`…). */
  Unit: string;
}

/** Wind speed and direction. */
interface Wind {
  /** How fast the wind blows. */
  Speed: Measure;
  /** Where the wind comes from. */
  Direction: { Localized: string };
}

/** Daytime part of a daily forecast. */
interface DayForecast {
  /** Short description of the weather (`Soleado`). */
  IconPhrase: string;
  /** Probability of precipitation, in percent. */
  PrecipitationProbability: number;
  /** Probability of thunderstorms, in percent. */
  ThunderstormProbability: number;
  /** Sustained wind. */
  Wind: Wind;
  /** Strongest gusts. */
  WindGust: Wind;
}

/** One air quality, pollen or UV index of a daily forecast. */
interface AirAndPollenIndex {
  /** Index name (`UVIndex`, `AirQuality`…). */
  Name: string;
  /** Numeric value of the index. */
  Value: number;
  /** Category of the value (`Alto`, `Buena`…). */
  Category: string;
}

/** Forecast of a single day. */
interface DailyForecast {
  /** Lowest and highest temperature of the day. */
  Temperature: { Minimum: Measure; Maximum: Measure };
  /** Daytime forecast. */
  Day: DayForecast;
  /** Air quality, pollen and UV indexes (not always present). */
  AirAndPollen?: AirAndPollenIndex[];
  /** Link to the forecast on AccuWeather. */
  Link: string;
}

/** One suggestion of the city autocomplete endpoint. */
export interface AutocompleteCity {
  /** AccuWeather key of the city, needed to ask for its forecast. */
  Key: string;
  /** City name in the requested language. */
  LocalizedName: string;
  /** Country the city belongs to. */
  Country: { LocalizedName: string };
}

/** Response of the daily forecast endpoint. */
export interface ForecastResponse {
  /** One entry per requested day (we ask for one). */
  DailyForecasts?: DailyForecast[];
}

/** A city found on AccuWeather. */
export interface City {
  /** AccuWeather key of the city. */
  key: string;
  /** City name. */
  name: string;
  /** Country name. */
  country: string;
}

/** Wind speed in a given direction. */
export interface WindReading {
  /** Wind speed, in `unit`. */
  speed: number;
  /** Unit of `speed` (`km/h`). */
  unit: string;
  /** Direction the wind comes from (`N`, `SO`…). */
  direction: string;
}

/** Today's weather in a city, in our own shape. */
export interface DailyWeather {
  /** Highest temperature, in °C. */
  temperatureMax: number;
  /** Lowest temperature, in °C. */
  temperatureMin: number;
  /** Short description of the day. */
  phrase: string;
  /** Sustained wind. */
  wind: WindReading;
  /** Strongest gusts. */
  windGust: WindReading;
  /** Probability of precipitation, in percent. */
  precipitationProbability: number;
  /** Probability of thunderstorms, in percent. */
  thunderstormProbability: number;
  /** UV index, when AccuWeather reports it. */
  uvIndex?: number;
  /** UV category (`Alto`…), when AccuWeather reports it. */
  uvCategory?: string;
  /** Link to the forecast on AccuWeather. */
  website: string;
}
