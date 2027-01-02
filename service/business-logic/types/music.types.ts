import type { Track, UnresolvedTrack } from 'lavalink-client';
import type { SpotifyCollectionKind } from '../../integrations/types/spotify.types';

/** Why the bot leaves a voice channel (the reason Lavalink is told). */
export enum LeaveReason {
  Alone = 'Alone',
  QueueEmpty = 'QueueEmpty',
}

/** How the queue repeats. */
export enum LoopMode {
  Off = 'off',
  Track = 'track',
  Queue = 'queue',
}

/** A song, as the embeds show it. */
export interface MusicTrack {
  /** Name of the song. */
  title: string;
  /** Artist or channel that uploaded it. */
  author: string;
  /** Page of the song (YouTube, Spotify...). */
  url?: string;
  /** Length of the song, in milliseconds. */
  durationMs: number;
  /** Cover or thumbnail of the song. */
  artworkUrl?: string;
  /** Live streams have no end. */
  isStream: boolean;
  /** Discord id of whoever asked for it. */
  requesterId?: string;
}

/** Who asks for something, and from where. */
export interface MusicContext {
  /** Server where the command was used. */
  guildId: string;
  /** Voice channel the user is in, when in one. */
  voiceChannelId?: string;
  /** Channel where the command was used: the bot writes there. */
  textChannelId: string;
  /** Who used the command. */
  userId: string;
  /** Ids of the roles of the user. */
  roleIds?: string[];
  /** Whether the user can manage the server, which makes them a DJ everywhere. */
  canManage?: boolean;
  /** People listening in the voice channel of the user (bots do not count). */
  listeners?: number;
  /** Tells whether the user can see and join a voice channel; without it, they cannot. */
  canListenIn?: (channelId: string) => boolean;
}

/** Who may control the music of a server. */
export interface MusicSettings {
  /** Role that controls the music; when set, everybody else can only listen and add songs. */
  djRoleId?: string;
  /** Whether `/music skip` needs the vote of most listeners. */
  voteSkip: boolean;
  /** Whether the parts of a video that are not music are skipped. */
  sponsorBlock: boolean;
}

/** What `/play` added to the queue: one song or a playlist. */
export enum PlayKind {
  Track = 'track',
  Playlist = 'playlist',
}

/** What `/play` added to the queue. */
export interface PlayResult {
  /** Whether one song or a whole playlist was added. */
  kind: PlayKind;
  /** The song, or the first song of the playlist. */
  first: MusicTrack;
  /** Songs added: 1, or the size of the playlist. */
  added: number;
  /** Name of the playlist, when a playlist was added. */
  playlistName?: string;
  /** Length of everything that was added, in milliseconds. */
  totalDurationMs: number;
  /** Place in the queue (1 plays next), or 0 when it starts right away. */
  queuePosition: number;
  /** Whether the playlist may have more songs than the ones added (only the first ~100 are read). */
  truncated?: boolean;
}

/** The song that plays now. */
export interface NowPlayingData {
  /** The song that is playing. */
  track: MusicTrack;
  /** How far the song has played, in milliseconds. */
  positionMs: number;
  /** Whether the player is paused. */
  paused: boolean;
  /** Volume of the player (100 is normal). */
  volume: number;
  /** How the queue repeats. */
  loop: LoopMode;
  /** Songs waiting in the queue. */
  upNext: number;
}

/** A song of the queue with its place in it. */
export interface QueueEntry {
  /** Place in the queue (the first waiting song is 1). */
  position: number;
  /** The song. */
  track: MusicTrack;
}

/** One page of the queue. */
export interface QueuePage {
  /** The song that is playing, when there is one. */
  current?: MusicTrack;
  /** Songs of this page with their place in the queue (the first waiting song is 1). */
  tracks: QueueEntry[];
  /** The page shown, from 1. */
  page: number;
  /** How many pages the queue has. */
  pages: number;
  /** Songs waiting in the queue. */
  total: number;
  /** Length of the whole queue, in milliseconds. */
  totalDurationMs: number;
  /** How the queue repeats. */
  loop: LoopMode;
}

/** How a vote to skip the song is going. */
export interface SkipVoteProgress {
  /** Votes the song has. */
  votes: number;
  /** Votes it needs to be skipped. */
  needed: number;
}

/** What `/skip` did. */
export interface SkipResult {
  /** The song that was skipped (or voted to skip). */
  skipped: MusicTrack;
  /** What plays now, `undefined` when it was the last song. */
  next?: MusicTrack;
  /** Set when the song was not skipped yet because more votes are needed. */
  vote?: SkipVoteProgress;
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
  /** The song that was played. */
  track: MusicTrack;
  /** Discord id of who asked for it, when known. */
  requesterId?: string;
  /** ISO timestamp. */
  playedAt: string;
}

/** What `/playlist save` kept. */
export interface SavedPlaylistResult {
  /** Name the playlist was saved with. */
  name: string;
  /** How many songs were saved. */
  songs: number;
  /** Whether it replaced one with the same name. */
  replaced: boolean;
}

/** What `/playlist load` added to the queue. */
export interface LoadedPlaylistResult extends PlayResult {
  /** Name of the playlist that was loaded. */
  name: string;
}

/** What to do with a request to skip the song. */
export type SkipDecision =
  | {
      /** The song can be skipped right away. */
      allowed: true;
    }
  | {
      /** The skip waits for more votes. */
      allowed: false;
      /** Votes the song has. */
      votes: number;
      /** Votes it needs to be skipped. */
      needed: number;
    };

/** Sound filters of `/music filter`. */
export enum MusicFilter {
  Off = 'off',
  BassBoost = 'bassboost',
  Nightcore = 'nightcore',
  Vaporwave = 'vaporwave',
  EightD = '8d',
  Karaoke = 'karaoke',
}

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
  playlistName?: string;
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
