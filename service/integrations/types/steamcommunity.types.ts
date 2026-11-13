/** How the user pointed at a Steam profile. */
export enum SteamInputKind {
  Id = 'id',
  Vanity = 'vanity',
}

/** A Steam profile given by its SteamID64 (number or `/profiles/<id>` link). */
export interface SteamIdInput {
  /** Always {@link SteamInputKind.Id}. */
  kind: SteamInputKind.Id;
  /** The SteamID64 (`76561197969209908`). */
  value: string;
}

/** A Steam profile given by its custom name (`/id/<name>` link or the name alone). */
export interface SteamVanityInput {
  /** Always {@link SteamInputKind.Vanity}. */
  kind: SteamInputKind.Vanity;
  /** The custom name (`gabelogannewell`). */
  value: string;
}

/** A Steam profile, as the user wrote it. */
export type SteamInput = SteamIdInput | SteamVanityInput;

/** A public Steam profile. */
export interface SteamProfile {
  /** SteamID64 of the profile. */
  id: string;
  /** Name the person uses in Steam. */
  name?: string;
  /** Avatar, full size. */
  avatar?: string;
  /** Page of the profile. */
  url: string;
}
