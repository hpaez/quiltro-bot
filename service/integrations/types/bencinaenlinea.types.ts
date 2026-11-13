/** A fuel price of a station, as `busqueda_estacion_filtro` sends it. */
export interface RawFuelPrice {
  /** Fuel code: `93`, `95`, `97`, `DI`, `KE`... and `A93`, `ADI`... for the self-service pump. */
  nombre_corto: string | null;
  /** Price in pesos per unit, as text with decimals (`1686.000`). */
  precio: string | null;
  /** When the price was set, Chilean wall clock (`2026-11-12 13:25:32`). */
  precio_fecha: string | null;
}

/** A gas station, as `busqueda_estacion_filtro` sends it. */
export interface RawStation {
  /** Id of the station in Bencina en Línea. */
  id: number | null;
  /** Id of the brand; its name comes from `marca_ciudadano`. */
  marca: number | null;
  /** Street address, written by the station itself. */
  direccion: string | null;
  /** Latitude, as text. */
  latitud: string | null;
  /** Longitude, as text. */
  longitud: string | null;
  /** Name of the commune (`Vallenar`, `Santiago Centro`). */
  comuna: string | null;
  /** `1` while the station is closed for maintenance. */
  en_mantenimiento_bandera: number | null;
  /** Prices of every fuel the station sells. */
  combustibles: RawFuelPrice[] | null;
}

/** `GET api.bencinaenlinea.cl/api/busqueda_estacion_filtro`: every station of the country. */
export interface StationsResponse {
  /** The stations. */
  data: RawStation[] | null;
}

/** A brand of gas stations, as `marca_ciudadano` sends it. */
export interface RawBrand {
  /** Id the stations point to. */
  id: number | null;
  /** Name of the brand (`COPEC`). */
  nombre: string | null;
}

/** `GET api.bencinaenlinea.cl/api/marca_ciudadano`: every brand. */
export interface BrandsResponse {
  /** The brands. */
  data: RawBrand[] | null;
}

/** Fuels the bot shows, by their code in Bencina en Línea. */
export enum Fuel {
  Gasoline93 = '93',
  Gasoline95 = '95',
  Gasoline97 = '97',
  Diesel = 'DI',
  Kerosene = 'KE',
}

/** Price of one fuel at one station. */
export interface FuelPrice {
  /** Which fuel. */
  fuel: Fuel;
  /** Price in pesos per liter. */
  price: number;
  /** When the station set the price, as an ISO timestamp in UTC. */
  updatedAt?: string;
}

/** Where a station is. */
export interface Coordinates {
  /** Latitude, in degrees. */
  latitude: number;
  /** Longitude, in degrees. */
  longitude: number;
}

/** A gas station with its prices, checked and in our own shape. */
export interface FuelStation {
  /** Id of the station in Bencina en Línea. */
  id: number;
  /** Name of the brand (`COPEC`), or `Sin marca`. */
  brand: string;
  /** Street address. */
  address: string;
  /** Commune as Bencina en Línea writes it (`Santiago Centro`). */
  commune: string;
  /** Where the station is, when it says so. */
  coordinates?: Coordinates;
  /** Prices of the fuels the bot shows; one per fuel at most. */
  prices: FuelPrice[];
}
