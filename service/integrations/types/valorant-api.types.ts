/** Every answer of valorant-api.com wraps its payload in `data`. */
export interface ValorantApiResponse<T> {
  /** HTTP status echoed by the API. */
  status: number;
  /** The payload of the endpoint. */
  data: T;
}

/** A map of `GET https://valorant-api.com/v1/maps` (only what Quiltro reads). */
export interface ValorantApiMap {
  /** Wide screenshot of the map (1920x1080). */
  splash: string | null;
  /** Bomb sites of the maps played in competitive (`A/B Sites`); `null` for the other modes. */
  tacticalDescription: string | null;
}
