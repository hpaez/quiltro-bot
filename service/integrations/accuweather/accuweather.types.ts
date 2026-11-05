/** Only the fields of the AccuWeather payloads that Jarvis reads. */

interface Measure {
  Value: number;
  Unit: string;
}

interface Wind {
  Speed: Measure;
  Direction: { Localized: string };
}

interface DayForecast {
  IconPhrase: string;
  PrecipitationProbability: number;
  ThunderstormProbability: number;
  Wind: Wind;
  WindGust: Wind;
}

interface AirAndPollenIndex {
  Name: string;
  Value: number;
  Category: string;
}

interface DailyForecast {
  Temperature: { Minimum: Measure; Maximum: Measure };
  Day: DayForecast;
  AirAndPollen?: AirAndPollenIndex[];
  Link: string;
}

export interface AutocompleteCity {
  Key: string;
  LocalizedName: string;
  Country: { LocalizedName: string };
}

export interface ForecastResponse {
  DailyForecasts?: DailyForecast[];
}

export interface City {
  key: string;
  name: string;
  country: string;
}

export interface WindReading {
  speed: number;
  unit: string;
  direction: string;
}

export interface DailyWeather {
  temperatureMax: number;
  temperatureMin: number;
  phrase: string;
  wind: WindReading;
  windGust: WindReading;
  precipitationProbability: number;
  thunderstormProbability: number;
  uvIndex?: number;
  uvCategory?: string;
  website: string;
}
