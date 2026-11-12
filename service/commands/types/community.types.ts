export const ROLE_BUTTON_PREFIX = 'role:';

/** What `/userinfo` shows about someone. */
export interface UserProfile {
  /** The unique identifier of the user. */
  id: string;
  /** The username of the user. */
  username: string;
  /** The display name of the user. */
  displayName: string;
  /** The avatar URL of the user. */
  avatarUrl: string;
  /** Whether the user is a bot. */
  isBot: boolean;
  /** Milliseconds since the epoch. */
  createdAt: number;
  /** When they joined this server, when they are a member of it. */
  joinedAt: number | undefined;
  /** Mentions of their roles, the highest first. */
  roles: string[];
  /** Server nickname, when they have one. */
  nickname: string | undefined;
}

/** What `/serverinfo` shows about a server. */
export interface ServerProfile {
  /** The unique identifier of the server. */
  id: string;
  /** The name of the server. */
  name: string;
  /** The icon URL of the server, if it has one. */
  iconUrl: string | undefined;
  /** The unique identifier of the server owner. */
  ownerId: string;
  /** Milliseconds since the epoch when the server was created. */
  createdAt: number;
  /** The number of members in the server. */
  members: number;
  /** The number of text channels in the server. */
  textChannels: number;
  /** The number of voice channels in the server. */
  voiceChannels: number;
  /** The number of roles in the server. */
  roles: number;
  /** The boost tier of the server. */
  boostTier: number;
  /** The number of boosts the server has. */
  boosts: number;
  /** The description of the server, if it has one. */
  description: string | undefined;
}

/** A role offered by a menu of roles. */
export interface RoleMenuOption {
  /** Id of the role. */
  id: string;
  /** Name of the role, the text of its button. */
  name: string;
}
