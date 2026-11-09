import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from 'discord.js';
import type {
  LoopMode,
  MusicTrack,
  NowPlayingData,
  PlayResult,
  QueuePage,
} from '../../business-logic/types/music.types';
import { formatDuration } from '../../helper/date';
import { shorten } from '../../helper/string';
import { MUSIC_BUTTON_PREFIX } from '../types/music.types';

const COLOR = 0x5865f2;
const PROGRESS_WIDTH = 16;
const TITLE_LENGTH = 70;

const LOOP_LABEL: Record<LoopMode, string> = {
  off: 'Apagada',
  track: 'La canción',
  queue: 'Toda la cola',
};

/**
 * Writes a song as a link that fits in a line of an embed.
 *
 * @param track - The song.
 * @returns For example `[Title](https://…)`, or just the title when it has no page.
 */
function trackLink(track: MusicTrack): string {
  // Brackets in a title would end the link before time.
  const title = shorten(track.title, TITLE_LENGTH).replace(/[[\]]/g, '');
  return track.url ? `[${title}](${track.url})` : title;
}

/**
 * @param track - The song.
 * @returns How long it lasts, or that it is a live stream.
 */
const lengthOf = (track: MusicTrack): string =>
  track.isStream ? '🔴 En vivo' : formatDuration(track.durationMs);

/**
 * Draws how far a song is.
 *
 * @param positionMs - Where the song is.
 * @param track - The song.
 * @returns For example `▬▬▬🔘▬▬▬▬ 1:23 / 3:45`.
 */
function progressBar(positionMs: number, track: MusicTrack): string {
  if (track.isStream || track.durationMs <= 0) {
    return `🔴 En vivo · ${formatDuration(positionMs)}`;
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

  if (result.kind === 'playlist') {
    embed
      .setTitle('📚 Playlist agregada')
      .setDescription(
        `**${shorten(result.playlistName ?? 'Playlist', TITLE_LENGTH)}**\n${result.added} canciones · ${formatDuration(result.totalDurationMs)}\n\nEmpieza con ${trackLink(first)}${result.truncated ? '\n\n✂️ La lista es larga: solo pude leer las primeras canciones.' : ''}`,
      );
  } else {
    embed
      .setTitle(
        result.queuePosition === 0
          ? '🎶 Reproduciendo ahora'
          : '➕ Agregada a la cola',
      )
      .setDescription(`${trackLink(first)}\n${first.author}`)
      .addFields({ name: '⏱️ Duración', value: lengthOf(first), inline: true });
    if (result.queuePosition > 0) {
      embed.addFields({
        name: '📍 Posición',
        value: String(result.queuePosition),
        inline: true,
      });
    }
  }

  if (first.artworkUrl) embed.setThumbnail(first.artworkUrl);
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
    .setTitle(data.paused ? '⏸️ En pausa' : '🎶 Sonando ahora')
    .setDescription(
      `**${trackLink(track)}**\n${track.author}\n\n${progressBar(data.positionMs, track)}`,
    )
    .addFields(
      { name: '🔊 Volumen', value: `${data.volume}%`, inline: true },
      { name: '🔁 Repetir', value: LOOP_LABEL[data.loop], inline: true },
      { name: '📚 En cola', value: String(data.upNext), inline: true },
    );

  if (track.requesterId) {
    embed.addFields({
      name: '🙋 Pedida por',
      value: `<@${track.requesterId}>`,
      inline: true,
    });
  }
  if (track.artworkUrl) embed.setThumbnail(track.artworkUrl);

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
    ? [`**Ahora:** ${trackLink(page.current)} · ${page.current.author}`, '']
    : [];

  lines.push(
    ...(page.tracks.length > 0
      ? page.tracks.map(
          ({ position, track }) =>
            `\`${position}.\` ${trackLink(track)} · ${track.author} · ${lengthOf(track)}`,
        )
      : ['_No hay más canciones en la cola._']),
  );

  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle('📚 Cola de reproducción')
    .setDescription(lines.join('\n'))
    .setFooter({
      text: `Página ${page.page}/${page.pages} · ${page.total} en cola · ${formatDuration(page.totalDurationMs)} · Repetir: ${LOOP_LABEL[page.loop]}`,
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
      state.paused ? 'Seguir' : 'Pausa',
    ),
    button('skip', '⏭️', 'Saltar'),
    button('stop', '⏹️', 'Parar', ButtonStyle.Danger),
    button(
      'loop',
      state.loop === 'track' ? '🔂' : '🔁',
      LOOP_LABEL[state.loop],
      state.loop === 'off' ? ButtonStyle.Secondary : ButtonStyle.Success,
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
