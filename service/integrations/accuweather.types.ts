export interface SearchParam {
  searchParam: string;
}

export interface CityKey {
  cityKey: number;
}

export interface AutocompleteResponse {
  Key: number;
  LocalizedName: string;
  Country: Country;
  AdministrativeArea: AdministrativeArea;
}

interface Country {
  LocalizedName: string;
}

interface AdministrativeArea {
  LocalizedName: string;
}

export interface City {
  key: number;
  name: string;
  country: string;
  region: string;
}

export interface ForecastResponse {
  DailyForecasts: DailyForecast[];
}

interface DailyForecast {
  Temperature: Temperature;
  Day: Period;
  Night: Period;
  AirAndPollen: AirAndPollen[];
  Link: string;
}

interface Temperature {
  Minimum: Minimum;
  Maximum: Maximum;
}

interface Minimum {
  Value: number;
  Unit: string;
  Phrase?: string;
}

interface Maximum {
  Value: number;
  Unit: string;
  Phrase?: string;
}

interface AirAndPollen {
  Name: string;
  Value: number;
  Category: string;
  CategoryValue: number;
  Type: string;
}

interface Period {
  Icon: number;
  IconPhrase: string;
  HasPrecipitation: boolean;
  ShortPhrase: string;
  LongPhrase: string;
  PrecipitationProbability: number;
  ThunderstormProbability: number;
  RainProbability: number;
  SnowProbability: number;
  IceProbability: number;
  Wind: Wind;
  WindGust: Wind;
  TotalLiquid: Value;
  Rain: Value;
  Snow: Value;
  Ice: Value;
}

interface Wind {
  Speed: Value;
  Direction: Direction;
}

interface Direction {
  Degrees: number;
  Localized: string;
}

interface Value {
  Value: number;
  Unit: string;
}

export interface Weather {
  temperatureMaximum: number;
  temperatureMinimum: number;
  phrase: string;
  wind: number;
  windUnit: string;
  windLocalized: string;
  windGust: number;
  windGustUnit: string;
  windGustLocalized: string;
  probabilityPrecipitation: number;
  probabilityThunderstorm: number;
  indexUV?: number;
  categoryUV?: string;
  website: string;
}
