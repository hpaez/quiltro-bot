/** What the bot needs to talk to Discord's OAuth2 (the login of the web dashboard). */
export interface OAuthCredentials {
  /** Id of the Discord application. */
  clientId: string;
  /** Secret of the Discord application. */
  clientSecret: string;
  /** Address Discord sends people back to; it must be registered in the Developer Portal. */
  redirectUri: string;
}

/** Who Discord says someone is, once they accepted the login. */
export interface DiscordIdentity {
  /** Discord id. */
  id: string;
  /** Username. */
  username: string;
  /** Display name, when they set one. */
  globalName: string | undefined;
  /** Hash of the avatar picture, when they have one. */
  avatar: string | undefined;
}
