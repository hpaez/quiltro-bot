import type { Client } from 'discord.js';
import type { GuildConfigStore } from '../../service/database/types/guild-config.types';
import type { ModerationStore } from '../../service/database/types/moderation-store.types';
import type { OAuthCredentials } from '../integrations/types/discord-oauth.types';
import type { SessionService } from '../business-logic/sessions';

/** The settings that turn the web API on. */
export interface ApiSettings {
  /** The Discord application, to log people in. */
  oauth: OAuthCredentials;
  /** Address of the API, such as `https://api-jarvis.hpaez.dev`. */
  publicUrl: string;
  /** Address of the website that uses the API, such as `https://jarvis.hpaez.dev`. */
  webOrigin: string;
}

/** Everything the routes of the API need, handed over by whoever builds it (the tests hand over fakes). */
export interface ApiDeps {
  /** The Discord client. */
  client: Client;
  /** The settings of the API. */
  settings: ApiSettings;
  /** Logins of the website. */
  sessions: SessionService;
  /** The settings of each server. */
  guildConfig: GuildConfigStore;
  /** Moderation cases. */
  moderation: ModerationStore;
}
