import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  PlaylistSummary,
  Playlist,
} from '../../database/types/music-store.types';
import type { LyricsResult } from '../../business-logic/types/lyrics.types';
import type {
  HistoryEntry,
  LoadedPlaylistResult,
  SavedPlaylistResult,
  MusicTrack,
  NowPlayingData,
  PlayResult,
  QueuePage,
} from '../../business-logic/types/music.types';
import { formatDuration } from '../../helper/date';
import { shorten } from '../../helper/string';
import { MUSIC_BUTTON_PREFIX } from '../types/music.types';
import { PlayKind, LoopMode } from '../../business-logic/types/music.types';
import { t } from '../../i18n/i18n';
import type { MessageKey } from '../../i18n/types/i18n.types';

const COLOR = 0x5865f2;
const PROGRESS_WIDTH = 16;
const TITLE_LENGTH = 70;

const LOOP_LABEL: Record<LoopMode, MessageKey> = {
  off: 'music.loopLabels.off',
  track: 'music.loopLabels.track',
  queue: 'music.loopLabels.queue',
};

/**
 * @param count - How many songs.
 * @returns For example `12 songs`.
 */
const songCount = (count: number): string =>
  t({ id: 'music.songs', params: { count } });

/**
 * Writes a song as a link that fits in a line of an embed.
 *
 * @param track - The song.
 * @returns For example `[Title](https://…)`, or just the title when it has no page.
 */
function trackLink(track: MusicTrack): string {
  const title = shorten(track.title, TITLE_LENGTH).replace(/[[\]]/g, '');
  return track.url ? `[${title}](${track.url})` : title;
}

/**
 * @param track - The song.
 * @returns How long it lasts, or that it is a live stream.
 */
const lengthOf = (track: MusicTrack): string =>
  track.isStream ? t({ id: 'music.live' }) : formatDuration(track.durationMs);

/**
 * Draws how far a song is.
 *
 * @param positionMs - Where the song is.
 * @param track - The song.
 * @returns For example `▬▬▬🔘▬▬▬▬ 1:23 / 3:45`.
 */
function progressBar(positionMs: number, track: MusicTrack): string {
  if (track.isStream || track.durationMs <= 0) {
    return `${t({ id: 'music.live' })} · ${formatDuration(positionMs)}`;
  }

  const ratio = Math.min(1, Math.max(0, positionMs / track.durationMs));
  const dot = Math.round(ratio * (PROGRESS_WIDTH - 1));
  const bar = '▬'.repeat(PROGRESS_WIDTH).split('');
  bar[dot] = '🔘';

  return `${bar.join('')} ${formatDuration(positionMs)} / ${formatDuration(track.durationMs)}`;
}

/**
 * Builds the embed that says what `/play` added.
 *
 * @param result - What was added and where.
 * @returns The embed.
 */
export function buildAddedEmbed(result: PlayResult): EmbedBuilder {
  const { first } = result;
  const embed = new EmbedBuilder().setColor(COLOR);

  if (result.kind === PlayKind.Playlist) {
    embed.setTitle(t({ id: 'music.playlistAdded' })).setDescription(
      t({
        id: 'music.playlistAddedDescription',
        params: {
          name: shorten(result.playlistName ?? 'Playlist', TITLE_LENGTH),
          songs: songCount(result.added),
          duration: formatDuration(result.totalDurationMs),
          first: trackLink(first),
        },
      }) +
        (result.truncated ? `\n\n${t({ id: 'music.playlistTruncated' })}` : ''),
    );
  } else {
    embed
      .setTitle(
        t({
          id:
            result.queuePosition === 0
              ? 'music.playingNow'
              : 'music.addedToQueue',
        }),
      )
      .setDescription(`${trackLink(first)}\n${first.author}`)
      .addFields({
        name: t({ id: 'music.duration' }),
        value: lengthOf(first),
        inline: true,
      });
    if (result.queuePosition > 0) {
      embed.addFields({
        name: t({ id: 'music.position' }),
        value: String(result.queuePosition),
        inline: true,
      });
    }
  }

  if (first.artworkUrl) {
    embed.setThumbnail(first.artworkUrl);
  }
  return embed;
}

/**
 * Builds the embed of the song that plays now.
 *
 * @param data - The song and how the player is doing.
 * @returns The embed.
 */
export function buildNowPlayingEmbed(data: NowPlayingData): EmbedBuilder {
  const { track } = data;
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(
      t({ id: data.paused ? 'music.pausedTitle' : 'music.nowPlayingTitle' }),
    )
    .setDescription(
      `**${trackLink(track)}**\n${track.author}\n\n${progressBar(data.positionMs, track)}`,
    )
    .addFields(
      {
        name: t({ id: 'music.volumeField' }),
        value: `${data.volume}%`,
        inline: true,
      },
      {
        name: t({ id: 'music.repeatField' }),
        value: t({ id: LOOP_LABEL[data.loop] }),
        inline: true,
      },
      {
        name: t({ id: 'music.queuedField' }),
        value: String(data.upNext),
        inline: true,
      },
    );

  if (track.requesterId) {
    embed.addFields({
      name: t({ id: 'music.requestedBy' }),
      value: `<@${track.requesterId}>`,
      inline: true,
    });
  }
  if (track.artworkUrl) {
    embed.setThumbnail(track.artworkUrl);
  }

  return embed;
}

/**
 * Builds the embed with the queue.
 *
 * @param page - The song that plays and one page of the songs waiting.
 * @returns The embed.
 */
export function buildQueueEmbed(page: QueuePage): EmbedBuilder {
  const lines = page.current
    ? [
        t({
          id: 'music.queueNow',
          params: {
            track: trackLink(page.current),
            author: page.current.author,
          },
        }),
        '',
      ]
    : [];

  lines.push(
    ...(page.tracks.length > 0
      ? page.tracks.map(
          ({ position, track }) =>
            `\`${position}.\` ${trackLink(track)} · ${track.author} · ${lengthOf(track)}`,
        )
      : [t({ id: 'music.queueEmpty' })]),
  );

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(t({ id: 'music.queueTitle' }))
    .setDescription(lines.join('\n'))
    .setFooter({
      text: t({
        id: 'music.queueFooter',
        params: {
          page: page.page,
          pages: page.pages,
          total: page.total,
          duration: formatDuration(page.totalDurationMs),
          loop: t({ id: LOOP_LABEL[page.loop] }),
        },
      }),
    });
}

/**
 * Builds the buttons under the player.
 *
 * @param state - Whether it is paused and how it repeats, which change the buttons.
 * @returns The row of buttons.
 */
export function buildPlayerButtons(
  state: Pick<NowPlayingData, 'paused' | 'loop'>,
): ActionRowBuilder<ButtonBuilder> {
  const button = (
    action: string,
    emoji: string,
    label: string,
    style = ButtonStyle.Secondary,
  ): ButtonBuilder =>
    new ButtonBuilder()
      .setCustomId(`${MUSIC_BUTTON_PREFIX}${action}`)
      .setEmoji(emoji)
      .setLabel(label)
      .setStyle(style);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    button(
      'pause',
      state.paused ? '▶️' : '⏸️',
      t({ id: state.paused ? 'music.buttons.resume' : 'music.buttons.pause' }),
    ),
    button('skip', '⏭️', t({ id: 'music.buttons.skip' })),
    button('stop', '⏹️', t({ id: 'music.buttons.stop' }), ButtonStyle.Danger),
    button(
      'loop',
      state.loop === LoopMode.Track ? '🔂' : '🔁',
      t({ id: LOOP_LABEL[state.loop] }),
      state.loop === LoopMode.Off ? ButtonStyle.Secondary : ButtonStyle.Success,
    ),
  );
}

/**
 * Builds the message of the player: the song that plays now with its buttons.
 *
 * @param data - The song and how the player is doing.
 * @returns What to send or edit.
 */
export const buildPlayerMessage = (data: NowPlayingData) => ({
  embeds: [buildNowPlayingEmbed(data)],
  components: [buildPlayerButtons(data)],
});

const LYRICS_LIMIT = 3800;
const SONGS_SHOWN = 15;

/**
 * @param result - The lyrics found.
 * @returns The embed with the lyrics, cut if they are too long for Discord.
 */
export function buildLyricsEmbed(result: LyricsResult): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(shorten(`📝 ${result.title} — ${result.artist}`, 250))
    .setDescription(
      result.instrumental
        ? t({ id: 'music.instrumental' })
        : shorten(result.lyrics, LYRICS_LIMIT),
    )
    .setFooter({ text: t({ id: 'music.lyricsSource' }) });
}

/**
 * @param entries - The songs the server played lately, newest first.
 * @returns The embed with the list.
 */
export function buildHistoryEmbed(entries: HistoryEntry[]): EmbedBuilder {
  const lines = entries.map(({ track, requesterId, playedAt }, index) => {
    const when = Math.floor(new Date(playedAt).getTime() / 1000);
    const who = requesterId
      ? ` · ${t({ id: 'music.requestedByInline', params: { user: `<@${requesterId}>` } })}`
      : '';
    return `\`${index + 1}.\` ${trackLink(track)} · ${track.author}${who} · <t:${when}:R>`;
  });

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(t({ id: 'music.historyTitle' }))
    .setDescription(
      lines.length > 0 ? lines.join('\n') : t({ id: 'music.historyEmpty' }),
    );
}

/**
 * @param playlists - The playlists of a user.
 * @returns The embed with their names and sizes.
 */
export function buildPlaylistListEmbed(
  playlists: PlaylistSummary[],
): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(t({ id: 'playlist.listTitle' }))
    .setDescription(
      playlists.length > 0
        ? playlists
            .map(
              ({ name, trackCount }) =>
                `• **${name}** · ${songCount(trackCount)}`,
            )
            .join('\n')
        : t({ id: 'playlist.none' }),
    );
}

/**
 * @param playlist - A playlist with its songs.
 * @returns The embed with its first songs.
 */
export function buildPlaylistEmbed(playlist: Playlist): EmbedBuilder {
  const shown = playlist.tracks.slice(0, SONGS_SHOWN);
  const lines = shown.map(
    (song, index) =>
      `\`${index + 1}.\` ${shorten(song.title, TITLE_LENGTH)} · ${song.author}`,
  );
  if (playlist.tracks.length > shown.length) {
    lines.push(
      t({
        id: 'playlist.more',
        params: { count: playlist.tracks.length - shown.length },
      }),
    );
  }

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(`💾 ${playlist.name}`)
    .setDescription(lines.join('\n') || t({ id: 'playlist.empty' }))
    .setFooter({ text: songCount(playlist.tracks.length) });
}

/**
 * @param result - What `/playlist load` added.
 * @returns The embed that says so.
 */
export const buildLoadedPlaylistEmbed = (
  result: LoadedPlaylistResult,
): EmbedBuilder => buildAddedEmbed({ ...result, playlistName: result.name });

/**
 * @param result - What `/playlist save` kept.
 * @returns The message that says so.
 */
export const savedPlaylistText = (result: SavedPlaylistResult): string =>
  t({
    id: result.replaced ? 'playlist.replaced' : 'playlist.saved',
    params: { name: result.name, songs: songCount(result.songs) },
  });
