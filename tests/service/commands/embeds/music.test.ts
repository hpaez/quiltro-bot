import { describe, expect, it } from 'vitest';
import {
  buildAddedEmbed,
  buildHistoryEmbed,
  buildLyricsEmbed,
  buildNowPlayingEmbed,
  buildPlayerButtons,
  buildPlayerMessage,
  buildQueueEmbed,
} from '../../../../service/commands/embeds/music';
import type {
  NowPlayingData,
  PlayResult,
  QueuePage,
} from '../../../../service/business-logic/types/music.types';
import { makeMusicTrack } from '../../../support/music';
import {
  LoopMode,
  PlayKind,
} from '../../../../service/business-logic/types/music.types';
import { Language, useLanguage } from '../../../support/i18n';

const played = (overrides: Partial<PlayResult> = {}): PlayResult => ({
  kind: PlayKind.Track,
  first: makeMusicTrack(),
  added: 1,
  playlistName: undefined,
  totalDurationMs: 180_000,
  queuePosition: 0,
  ...overrides,
});

const nowPlaying = (
  overrides: Partial<NowPlayingData> = {},
): NowPlayingData => ({
  track: makeMusicTrack(),
  positionMs: 90_000,
  paused: false,
  volume: 50,
  loop: LoopMode.Off,
  upNext: 2,
  ...overrides,
});

const queuePage = (overrides: Partial<QueuePage> = {}): QueuePage => ({
  current: undefined,
  tracks: [],
  page: 1,
  pages: 1,
  total: 0,
  totalDurationMs: 0,
  loop: LoopMode.Off,
  ...overrides,
});

const fieldsOf = (embed: {
  toJSON: () => { fields?: { name: string; value: string }[] };
}) =>
  Object.fromEntries(
    (embed.toJSON().fields ?? []).map(({ name, value }) => [name, value]),
  );

useLanguage(Language.SpanishLatam);

describe('buildAddedEmbed', () => {
  it('[SUCCESS] says a song that starts right away is playing now', () => {
    const embed = buildAddedEmbed(played()).toJSON();

    expect(embed.title).toBe('🎶 Reproduciendo ahora');
    expect(embed.description).toBe('[Song](https://youtu.be/id)\nArtist');
    expect(fieldsOf(buildAddedEmbed(played()))).toEqual({
      '⏱️ Duración': '3:00',
    });
  });

  it('[SUCCESS] says where in the queue a song waits', () => {
    const embed = buildAddedEmbed(played({ queuePosition: 4 }));

    expect(embed.toJSON().title).toBe('➕ Agregada a la cola');
    expect(fieldsOf(embed)['📍 Posición']).toBe('4');
  });

  it('[SUCCESS] shows a live stream as live instead of a length', () => {
    const embed = buildAddedEmbed(
      played({ first: makeMusicTrack({ isStream: true }) }),
    );

    expect(fieldsOf(embed)['⏱️ Duración']).toBe('🔴 En vivo');
  });

  it('[SUCCESS] writes the title alone when the song has no page, without brackets', () => {
    const embed = buildAddedEmbed(
      played({
        first: makeMusicTrack({ title: 'A [Live] song', url: undefined }),
      }),
    );

    expect(embed.toJSON().description).toBe('A Live song\nArtist');
  });

  it('[SUCCESS] puts the cover of the song as thumbnail', () => {
    const embed = buildAddedEmbed(
      played({
        first: makeMusicTrack({ artworkUrl: 'https://img.test/a.jpg' }),
      }),
    );

    expect(embed.toJSON().thumbnail?.url).toBe('https://img.test/a.jpg');
  });

  it('[SUCCESS] describes a playlist with its name, size and first song', () => {
    const embed = buildAddedEmbed(
      played({
        kind: PlayKind.Playlist,
        added: 12,
        playlistName: 'Road trip',
        totalDurationMs: 3_725_000,
      }),
    ).toJSON();

    expect(embed.title).toBe('📚 Playlist agregada');
    expect(embed.description).toContain('**Road trip**');
    expect(embed.description).toContain('12 canciones · 1:02:05');
    expect(embed.description).toContain('[Song](https://youtu.be/id)');
  });

  it('[SUCCESS] calls a playlist without a name just "Playlist"', () => {
    const embed = buildAddedEmbed(
      played({ kind: PlayKind.Playlist, added: 3 }),
    );

    expect(embed.toJSON().description).toContain('**Playlist**');
    expect(embed.toJSON().description).not.toContain('✂️');
  });

  it('[SUCCESS] warns when only the first songs of a long playlist were read', () => {
    const embed = buildAddedEmbed(
      played({ kind: PlayKind.Playlist, added: 100, truncated: true }),
    );

    expect(embed.toJSON().description).toContain(
      '✂️ La lista es larga: solo pude leer las primeras canciones.',
    );
  });
});

describe('buildNowPlayingEmbed', () => {
  it('[SUCCESS] shows the song, the progress and how the player is doing', () => {
    const embed = buildNowPlayingEmbed(nowPlaying());
    const json = embed.toJSON();

    expect(json.title).toBe('🎶 Sonando ahora');
    expect(json.description).toContain('**[Song](https://youtu.be/id)**');
    expect(json.description).toContain('1:30 / 3:00');
    expect(json.description).toContain('🔘');
    expect(fieldsOf(embed)).toEqual({
      '🔊 Volumen': '50%',
      '🔁 Repetir': 'Apagada',
      '📚 En cola': '2',
    });
  });

  it('[SUCCESS] says when the player is paused', () => {
    const embed = buildNowPlayingEmbed(nowPlaying({ paused: true }));

    expect(embed.toJSON().title).toBe('⏸️ En pausa');
  });

  it('[SUCCESS] keeps the dot of the bar inside it when the position is out of range', () => {
    const before = buildNowPlayingEmbed(nowPlaying({ positionMs: -5 }));
    const after = buildNowPlayingEmbed(nowPlaying({ positionMs: 999_999 }));

    expect(before.toJSON().description).toContain('🔘▬');
    expect(after.toJSON().description).toContain('▬🔘 16:39 / 3:00');
  });

  it.each([
    ['a live stream', makeMusicTrack({ isStream: true })],
    ['a song with no length', makeMusicTrack({ durationMs: 0 })],
  ])('[SUCCESS] draws no bar for %s', (_, track) => {
    const embed = buildNowPlayingEmbed(nowPlaying({ track }));

    expect(embed.toJSON().description).toContain('🔴 En vivo · 1:30');
    expect(embed.toJSON().description).not.toContain('🔘');
  });

  it('[SUCCESS] says who asked for the song and shows its cover', () => {
    const embed = buildNowPlayingEmbed(
      nowPlaying({
        track: makeMusicTrack({
          requesterId: '42',
          artworkUrl: 'https://img.test/a.jpg',
        }),
        loop: LoopMode.Queue,
      }),
    );

    expect(fieldsOf(embed)['🙋 Pedida por']).toBe('<@42>');
    expect(fieldsOf(embed)['🔁 Repetir']).toBe('Toda la cola');
    expect(embed.toJSON().thumbnail?.url).toBe('https://img.test/a.jpg');
  });
});

describe('buildQueueEmbed', () => {
  it('[SUCCESS] says there is nothing else when the queue is empty', () => {
    const embed = buildQueueEmbed(queuePage()).toJSON();

    expect(embed.title).toBe('📚 Cola de reproducción');
    expect(embed.description).toBe('_No hay más canciones en la cola._');
    expect(embed.footer?.text).toBe(
      'Página 1/1 · 0 en cola · 0:00 · Repetir: Apagada',
    );
  });

  it('[SUCCESS] lists the song that plays and the ones that wait', () => {
    const embed = buildQueueEmbed(
      queuePage({
        current: makeMusicTrack({ title: 'Now' }),
        tracks: [
          { position: 1, track: makeMusicTrack({ title: 'Next' }) },
          {
            position: 2,
            track: makeMusicTrack({ title: 'Live', isStream: true }),
          },
        ],
        page: 2,
        pages: 3,
        total: 22,
        totalDurationMs: 3_600_000,
        loop: LoopMode.Track,
      }),
    ).toJSON();

    expect(embed.description).toBe(
      [
        '**Ahora:** [Now](https://youtu.be/id) · Artist',
        '',
        '`1.` [Next](https://youtu.be/id) · Artist · 3:00',
        '`2.` [Live](https://youtu.be/id) · Artist · 🔴 En vivo',
      ].join('\n'),
    );
    expect(embed.footer?.text).toBe(
      'Página 2/3 · 22 en cola · 1:00:00 · Repetir: La canción',
    );
  });
});

describe('buildPlayerButtons', () => {
  const buttonsOf = (state: Pick<NowPlayingData, 'paused' | 'loop'>) =>
    buildPlayerButtons(state)
      .toJSON()
      .components.map(component => ({
        id: (component as { custom_id: string }).custom_id,
        label: (component as { label: string }).label,
        emoji: (component as { emoji: { name: string } }).emoji.name,
        style: (component as { style: number }).style,
      }));

  it('[SUCCESS] offers pause, skip, stop and loop in that order', () => {
    expect(buttonsOf({ paused: false, loop: LoopMode.Off })).toEqual([
      { id: 'music:pause', label: 'Pausa', emoji: '⏸️', style: 2 },
      { id: 'music:skip', label: 'Saltar', emoji: '⏭️', style: 2 },
      { id: 'music:stop', label: 'Parar', emoji: '⏹️', style: 4 },
      { id: 'music:loop', label: 'Apagada', emoji: '🔁', style: 2 },
    ]);
  });

  it('[SUCCESS] turns the pause button into a resume button while paused', () => {
    const [pause] = buttonsOf({ paused: true, loop: LoopMode.Off });

    expect(pause).toMatchObject({ label: 'Seguir', emoji: '▶️' });
  });

  it.each([
    [LoopMode.Track, 'La canción', '🔂'],
    [LoopMode.Queue, 'Toda la cola', '🔁'],
  ] as const)(
    '[SUCCESS] highlights the loop button when it repeats %s',
    (loop, label, emoji) => {
      const [, , , button] = buttonsOf({ paused: false, loop });

      expect(button).toMatchObject({ label, emoji, style: 3 });
    },
  );
});

describe('buildPlayerMessage', () => {
  it('[SUCCESS] puts the song and its buttons in one message', () => {
    const message = buildPlayerMessage(nowPlaying());

    expect(message.embeds).toHaveLength(1);
    expect(message.components).toHaveLength(1);
  });
});

describe('buildHistoryEmbed', () => {
  it('[SUCCESS] lists the songs, and who asked for them when it is known', () => {
    const embed = buildHistoryEmbed([
      {
        track: makeMusicTrack({ title: 'One' }),
        requesterId: 'u1',
        playedAt: '2026-01-01T00:00:00Z',
      },
      {
        track: makeMusicTrack({ title: 'Two' }),
        requesterId: undefined,
        playedAt: '2026-01-01T00:00:00Z',
      },
    ]).toJSON();

    expect(embed.description).toContain('<@u1>');
    expect(embed.description?.split('\n')[1]).not.toContain('pedida por');
  });
});

describe('buildLyricsEmbed', () => {
  it('[SUCCESS] says an instrumental song has no lyrics', () => {
    const embed = buildLyricsEmbed({
      title: 'T',
      artist: 'A',
      lyrics: '',
      instrumental: true,
    }).toJSON();

    expect(embed.description).toContain('instrumental');
  });

  it('[SUCCESS] shortens a very long lyric to fit in a message', () => {
    const embed = buildLyricsEmbed({
      title: 'T',
      artist: 'A',
      lyrics: 'la '.repeat(5000),
      instrumental: false,
    }).toJSON();

    expect(embed.description?.length).toBeLessThanOrEqual(4096);
  });
});
