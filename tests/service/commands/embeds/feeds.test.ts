import { describe, expect, it } from 'vitest';
import {
  bossAlertText,
  buildBossEmbed,
  buildDealPageEmbed,
  buildFeedListEmbed,
  buildFreeGameEmbed,
  buildFreeGamePageEmbed,
  buildFreeGamesEmbed,
  buildStreamEmbed,
} from '../../../../service/commands/embeds/feeds';
import type { DealPage } from '../../../../service/business-logic/types/feeds.types';
import type { Feed } from '../../../../service/database/types/feeds-store.types';
import type { EpicGame } from '../../../../service/integrations/types/epicgames.types';
import type { SteamDeal } from '../../../../service/integrations/types/cheapshark.types';
import type { SteamGame } from '../../../../service/integrations/types/steam.types';
import type { TwitchStream } from '../../../../service/integrations/types/twitch.types';

const game = (overrides: Partial<EpicGame> = {}): EpicGame => ({
  id: 'g1',
  title: 'Game One',
  seller: 'Studio',
  url: 'https://store.test/g1',
  imageUrl: 'https://img.test/g1.png',
  startsAt: 1_000_000,
  endsAt: 2_000_000,
  normalPrice: '$19.99',
  ...overrides,
});

const deal = (overrides: Partial<SteamDeal> = {}): SteamDeal => ({
  title: 'Cool Game',
  salePrice: 4.99,
  normalPrice: 19.99,
  savings: 75,
  steamAppId: '1',
  url: 'https://store.steampowered.com/app/1',
  thumbnailUrl: 'https://img.test/thumb.jpg',
  metacriticScore: 88,
  ratingText: 'Very Positive',
  ratingPercent: 92,
  ratingCount: 12345,
  ...overrides,
});

const steamGame = (overrides: Partial<SteamGame> = {}): SteamGame => ({
  appId: 1,
  name: 'Juego Genial',
  description: 'Un juego muy bueno',
  headerImage: 'https://img.test/header.jpg',
  isFree: false,
  genres: ['Acción'],
  developers: ['Dev'],
  publishers: ['Pub A', 'Pub B'],
  initial: 1_999_000,
  final: 499_000,
  discount: 75,
  ...overrides,
});

const dealPage = (overrides: Partial<DealPage> = {}): DealPage => ({
  maxPrice: 15,
  index: 1,
  total: 5,
  deal: deal(),
  details: steamGame(),
  ...overrides,
});

/**
 * Reads a field of an embed.
 *
 * @param embed - The embed.
 * @param embed.fields - Its fields.
 * @param name - The name of the field.
 * @returns The value of the field.
 */
const field = (
  embed: { fields?: { name: string; value: string }[] },
  name: string,
): string | undefined => embed.fields?.find(item => item.name === name)?.value;

const stream = (overrides: Partial<TwitchStream> = {}): TwitchStream => ({
  login: 'ana',
  displayName: 'Ana',
  title: 'Ranked',
  game: 'Chess',
  viewers: 10,
  thumbnailUrl: 'https://img.test/s.jpg',
  startedAt: 1_000_000,
  ...overrides,
});

describe('buildFreeGamePageEmbed', () => {
  it('[ERROR] says what Epic does not tell, and goes without synopsis, link and picture', () => {
    const embed = buildFreeGamePageEmbed(
      {
        game: game({
          seller: undefined,
          url: undefined,
          imageUrl: undefined,
          normalPrice: undefined,
        }),
        isFreeNow: true,
      },
      1,
      1,
    ).toJSON();

    expect(embed.description).toBeUndefined();
    expect(embed.url).toBeUndefined();
    expect(embed.image).toBeUndefined();
    expect(embed.fields?.slice(1).map(field => field.value)).toEqual([
      'N/D',
      'N/D',
      'N/D',
    ]);
  });

  it('[SUCCESS] shows a game that is free now with its synopsis and who makes it', () => {
    const embed = buildFreeGamePageEmbed(
      {
        game: game({
          description: 'A game about games.',
          developer: 'Dev Studio',
          publisher: 'Big Publisher',
        }),
        isFreeNow: true,
      },
      1,
      3,
    ).toJSON();

    expect(embed).toMatchObject({
      title: 'Game One',
      url: 'https://store.test/g1',
      description: 'A game about games.',
      image: { url: 'https://img.test/g1.png' },
      footer: { text: 'Juego 1 de 3 · Datos de Epic Games' },
    });
    expect(embed.fields?.[0]?.value).toContain('🟢 **Gratis ahora**');
    expect(embed.fields?.slice(1)).toEqual([
      { name: 'Desarrollador', value: 'Dev Studio', inline: true },
      { name: 'Distribuidor', value: 'Big Publisher', inline: true },
      { name: 'Precio normal', value: '~~$19.99~~', inline: true },
    ]);
  });

  it('[SUCCESS] says a game is coming and uses the seller as publisher', () => {
    const embed = buildFreeGamePageEmbed(
      { game: game(), isFreeNow: false },
      2,
      3,
    ).toJSON();

    expect(embed.fields?.[0]?.value).toContain('🕒 **Próximamente**');
    expect(embed.fields?.[2]?.value).toBe('Studio');
  });
});

describe('buildFreeGamesEmbed', () => {
  it('[SUCCESS] lists the games that are free and the ones that will be', () => {
    const embed = buildFreeGamesEmbed({
      now: [game()],
      upcoming: [game({ id: 'g2', title: 'Game Two', url: undefined })],
    }).toJSON();

    expect(embed.description).toContain('[Game One](https://store.test/g1)');
    expect(embed.description).toContain('gratis hasta');
    expect(embed.thumbnail?.url).toBe('https://img.test/g1.png');
    expect(embed.fields?.[0]?.value).toContain('**Game Two** — gratis desde');
  });

  it('[SUCCESS] says when nothing is free and shows no extras', () => {
    const embed = buildFreeGamesEmbed({
      now: [game({ imageUrl: undefined })],
      upcoming: [],
    }).toJSON();
    const empty = buildFreeGamesEmbed({ now: [], upcoming: [] }).toJSON();

    expect(embed.thumbnail).toBeUndefined();
    expect(embed.fields).toBeUndefined();
    expect(empty.description).toContain('no hay juegos gratis');
  });
});

describe('buildFreeGameEmbed', () => {
  it('[SUCCESS] announces a game with its page, picture, price and seller', () => {
    const embed = buildFreeGameEmbed(game()).toJSON();

    expect(embed.title).toContain('Game One');
    expect(embed.url).toBe('https://store.test/g1');
    expect(embed.image?.url).toBe('https://img.test/g1.png');
    expect(embed.description).toContain('~~$19.99~~');
    expect(embed.footer?.text).toBe('Studio');
  });

  it('[SUCCESS] leaves out what Epic did not tell', () => {
    const embed = buildFreeGameEmbed(
      game({
        url: undefined,
        imageUrl: undefined,
        seller: undefined,
        normalPrice: undefined,
      }),
    ).toJSON();

    expect(embed.url).toBeUndefined();
    expect(embed.image).toBeUndefined();
    expect(embed.footer).toBeUndefined();
    expect(embed.description).not.toContain('Precio normal');
  });
});

describe('buildDealPageEmbed', () => {
  it('[ERROR] says when there are no deals', () => {
    const embed = buildDealPageEmbed(
      dealPage({ deal: undefined, details: undefined, total: 0 }),
    ).toJSON();

    expect(embed.description).toContain('No encontré');
    expect(embed.fields).toBeUndefined();
  });

  it('[ERROR] falls back to CheapShark when Steam did not tell the details', () => {
    const embed = buildDealPageEmbed(
      dealPage({
        details: undefined,
        deal: deal({
          metacriticScore: undefined,
          ratingText: undefined,
          ratingPercent: undefined,
          ratingCount: undefined,
        }),
      }),
    ).toJSON();

    expect(embed.title).toBe('Cool Game');
    expect(embed.description).toBeUndefined();
    expect(field(embed, 'Descuento')).toBe('~~US$19.99~~ → **US$4.99** (-75%)');
    expect(field(embed, 'Desarrollador')).toBe('N/D');
    expect(field(embed, 'Distribuidor')).toBe('N/D');
    expect(field(embed, 'Reseñas de Steam')).toBe('N/D');
    expect(field(embed, 'Metacritic')).toBe('N/D');
    expect(embed.image?.url).toBe('https://img.test/thumb.jpg');
  });

  it('[ERROR] keeps the review text of Steam when it does not know it, without counts', () => {
    const embed = buildDealPageEmbed(
      dealPage({
        deal: deal({ ratingText: 'Weird', ratingCount: undefined }),
      }),
    ).toJSON();

    expect(field(embed, 'Reseñas de Steam')).toBe('💬 **Weird**');
  });

  it('[ERROR] shows the dollars when Steam Chile has no discount', () => {
    const embed = buildDealPageEmbed(
      dealPage({ details: steamGame({ discount: 0 }) }),
    ).toJSON();

    expect(field(embed, 'Descuento')).toContain('US$4.99');
  });

  it('[SUCCESS] shows the deal with its details in pesos, reviews and Metacritic', () => {
    const embed = buildDealPageEmbed(dealPage()).toJSON();

    expect(embed.author?.name).toBe('Ofertas de Steam hasta US$15.00');
    expect(embed.title).toBe('Juego Genial');
    expect(embed.url).toBe('https://store.steampowered.com/app/1');
    expect(embed.description).toBe('Un juego muy bueno');
    expect(field(embed, 'Descuento')).toBe('~~$19.990~~ → **$4.990** (-75%)');
    expect(field(embed, 'Desarrollador')).toBe('Dev');
    expect(field(embed, 'Distribuidor')).toBe('Pub A, Pub B');
    expect(field(embed, 'Géneros')).toBe('Acción');
    expect(field(embed, 'Reseñas de Steam')).toBe(
      '👍 **Muy positivas**\n92% de 12.345 reseñas',
    );
    expect(field(embed, 'Metacritic')).toBe('🟩 **88**/100');
    expect(embed.image?.url).toBe('https://img.test/header.jpg');
    expect(embed.footer?.text).toBe(
      'Oferta 2 de 5 · Datos de Steam y CheapShark',
    );
  });

  it.each([
    [60, '🟨 **60**/100'],
    [40, '🟥 **40**/100'],
  ])('[SUCCESS] colors a Metacritic score of %s', (score, expected) => {
    const embed = buildDealPageEmbed(
      dealPage({ deal: deal({ metacriticScore: score }) }),
    ).toJSON();

    expect(field(embed, 'Metacritic')).toBe(expected);
  });
});

describe('buildStreamEmbed', () => {
  it('[SUCCESS] announces who is live, with the game and the picture', () => {
    const embed = buildStreamEmbed(stream()).toJSON();

    expect(embed.title).toContain('Ana');
    expect(embed.url).toBe('https://www.twitch.tv/ana');
    expect(embed.description).toBe('Ranked');
    expect(embed.fields?.[0]).toMatchObject({
      name: 'Jugando',
      value: 'Chess',
    });
    expect(embed.image?.url).toBe('https://img.test/s.jpg');
  });

  it('[SUCCESS] leaves out what is missing', () => {
    const embed = buildStreamEmbed(
      stream({ title: '', game: undefined, thumbnailUrl: undefined }),
    ).toJSON();

    expect(embed.description).toBeUndefined();
    expect(embed.fields).toBeUndefined();
    expect(embed.image).toBeUndefined();
  });
});

describe('boss embeds', () => {
  it('[SUCCESS] lists the next bosses with the zone of the schedule', () => {
    const embed = buildBossEmbed(
      [{ at: 1_000_000, bosses: ['Kzarka', 'Nouver'] }],
      'America/Santiago',
    ).toJSON();

    expect(embed.description).toContain('**Kzarka, Nouver**');
    expect(embed.footer?.text).toContain('America/Santiago');
  });

  it('[SUCCESS] says when the schedule has nothing ahead', () => {
    expect(buildBossEmbed([], 'UTC').toJSON().description).toContain(
      'No hay jefes',
    );
  });

  it('[SUCCESS] writes the alert with the time left and the bosses', () => {
    expect(bossAlertText({ at: 1_000_000, bosses: ['Kzarka'] })).toBe(
      '🐉 Aparecen <t:1000:R>: **Kzarka**',
    );
  });
});

describe('buildFeedListEmbed', () => {
  const feed = (overrides: Partial<Feed>): Feed => ({
    id: 1,
    guildId: 'guild-1',
    channelId: 'chan-1',
    kind: 'youtube',
    target: 'UC1',
    label: 'Ana TV',
    state: null,
    ...overrides,
  });

  it('[SUCCESS] lists each subscription with its number, kind and channel', () => {
    const embed = buildFeedListEmbed([
      feed({}),
      feed({ id: 2, kind: 'twitch', label: 'Ana' }),
      feed({ id: 3, kind: 'freegames', label: 'Epic' }),
    ]).toJSON();

    expect(embed.description).toContain(
      '**#1** 📺 YouTube · Ana TV → <#chan-1>',
    );
    expect(embed.description).toContain('**#2** 🟣 Twitch · Ana');
    expect(embed.description).toContain('**#3** 🎁 Juegos gratis · Epic');
  });

  it('[SUCCESS] explains how to start when there is nothing', () => {
    expect(buildFeedListEmbed([]).toJSON().description).toContain(
      '/notify youtube',
    );
  });
});
