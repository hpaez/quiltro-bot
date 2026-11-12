import type { Track, UnresolvedTrack } from 'lavalink-client';
import type { SpotifyCollectionKind } from '../../integrations/types/spotify.types';

export const LEAVE_REASONS = {
  alone: 'Alone',
  queueEmpty: 'QueueEmpty',
} as const;

/** How the queue repeats. */
export type LoopMode = 'off' | 'track' | 'queue';

/** A song, as the embeds show it. */
export interface MusicTrack {
  title: string;
  author: string;
  /** Page of the song (YouTube, Spotify...). */
  url: string | undefined;
  durationMs: number;
  artworkUrl: string | undefined;
  /** Live streams have no end. */
  isStream: boolean;
  /** Discord id of whoever asked for it. */
  requesterId: string | undefined;
}

/** Who asks for something, and from where. */
export interface MusicContext {
  guildId: string;
  /** Voice channel the user is in, `null` when in none. */
  voiceChannelId: string | null;
  /** Channel where the command was used: the bot writes there. */
  textChannelId: string;
  userId: string;
  /** Ids of the roles of the user. */
  roleIds?: string[];
  /** Whether the user can manage the server, which makes them a DJ everywhere. */
  canManage?: boolean;
  /** People listening in the voice channel of the user (bots do not count). */
  listeners?: number;
}

/** Who may control the music of a server. */
export interface MusicSettings {
  /** Role that controls the music; when set, everybody else can only listen and add songs. */
  djRoleId: string | undefined;
  /** Whether `/music skip` needs the vote of most listeners. */
  voteSkip: boolean;
  /** Whether the parts of a video that are not music are skipped. */
  sponsorBlock: boolean;
}

/** What `/play` added to the queue. */
export interface PlayResult {
  kind: 'track' | 'playlist';
  /** The song, or the first song of the playlist. */
  first: MusicTrack;
  /** Songs added: 1, or the size of the playlist. */
  added: number;
  playlistName: string | undefined;
  totalDurationMs: number;
  /** Place in the queue (1 plays next), or 0 when it starts right away. */
  queuePosition: number;
  /** Whether the playlist may have more songs than the ones added (only the first ~100 are read). */
  truncated?: boolean;
}

/** The song that plays now. */
export interface NowPlayingData {
  track: MusicTrack;
  positionMs: number;
  paused: boolean;
  volume: number;
  loop: LoopMode;
  /** Songs waiting in the queue. */
  upNext: number;
}

/** One page of the queue. */
export interface QueuePage {
  current: MusicTrack | undefined;
  /** Songs of this page with their place in the queue (the first waiting song is 1). */
  tracks: { position: number; track: MusicTrack }[];
  page: number;
  pages: number;
  total: number;
  totalDurationMs: number;
  loop: LoopMode;
}

/** What `/skip` did. */
export interface SkipResult {
  skipped: MusicTrack;
  /** What plays now, `undefined` when it was the last song. */
  next: MusicTrack | undefined;
  /** Set when the song was not skipped yet because more votes are needed. */
  vote?: { votes: number; needed: number };
}

/** A choice of the autocomplete of `/play`. */
export interface MusicSuggestion {
  /** What the user sees (up to 100 characters). */
  name: string;
  /** What `/play` receives (up to 100 characters): the link of the song when it fits. */
  value: string;
}

/** A song of the history, as `/music history` shows it. */
export interface HistoryEntry {
  track: MusicTrack;
  requesterId: string | undefined;
  /** ISO timestamp. */
  playedAt: string;
}

/** What `/playlist save` kept. */
export interface SavedPlaylistResult {
  name: string;
  songs: number;
  /** Whether it replaced one with the same name. */
  replaced: boolean;
}

/** What `/playlist load` added to the queue. */
export interface LoadedPlaylistResult extends PlayResult {
  name: string;
}

/** What to do with a request to skip the song. */
export type SkipDecision =
  | { allowed: true }
  | {
      /** The skip waits for more votes. */
      allowed: false;
      /** Votes the song has. */
      votes: number;
      /** Votes it needs to be skipped. */
      needed: number;
    };

export const MUSIC_FILTERS = [
  'off',
  'bassboost',
  'nightcore',
  'vaporwave',
  '8d',
  'karaoke',
] as const;

/** One of {@link MUSIC_FILTERS}. */
export type MusicFilter = (typeof MUSIC_FILTERS)[number];

/** A link that Lavalink cannot load from the server, which the bot reads by itself. */
export type ReadableLink =
  | {
      /** A Spotify album or playlist. */
      kind: 'spotify';
      /** Whether it is an album or a playlist. */
      collection: SpotifyCollectionKind;
      /** Spotify id of the album or playlist. */
      id: string;
    }
  | {
      /** A YouTube playlist. */
      kind: 'youtube-playlist';
      /** Id of the playlist (`list=` in the link). */
      id: string;
    }
  | {
      /** A YouTube video. */
      kind: 'youtube-video';
      /** Id of the video (`v=` in the link). */
      id: string;
    };

/** The songs behind a link or a name, ready for the queue. */
export interface FoundTracks {
  /** The song, or the first song of the playlist. */
  first: Track | UnresolvedTrack;
  /** Every song found, the first one included. */
  tracks: (Track | UnresolvedTrack)[];
  /** Whether it was one song or a playlist. */
  kind: PlayResult['kind'];
  /** Name of the playlist, when it was one. */
  playlistName: string | undefined;
  /** Whether the list may be longer than what could be read. */
  truncated: boolean;
}

/** What to change in the music settings of a server; what is left out stays as it is. */
export interface MusicSettingsChanges {
  /** Role that can control the music; `null` removes it. */
  djRoleId?: string | null;
  /** Whether skipping a song needs votes. */
  voteSkip?: boolean;
  /** Whether the sponsored parts of the videos are skipped. */
  sponsorBlock?: boolean;
}

/** The votes to skip the song that is playing in a server. */
export interface SkipVote {
  /** Which song the votes are for, so they do not count for the next one. */
  songKey: string;
  /** Who voted. */
  voters: Set<string>;
}

/** A song after moving to another place of it. */
export interface SeekResult {
  /** The song that plays. */
  track: MusicTrack;
  /** The place it went to, in milliseconds. */
  positionMs: number;
}

/** A link to an album or playlist of Spotify. */
export type SpotifyLink = Extract<ReadableLink, { kind: 'spotify' }>;
