import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as crypto from '../../../service/commands/crypto';
import * as imdb from '../../../service/commands/imdb';
import * as justwatch from '../../../service/commands/justwatch';
import * as knasta from '../../../service/commands/knasta';
import * as ping from '../../../service/commands/ping';
import * as solotodo from '../../../service/commands/solotodo';
import * as steam from '../../../service/commands/steam';
import * as stock from '../../../service/commands/stock';
import * as teleton from '../../../service/commands/teleton';
import * as weather from '../../../service/commands/weather';
import { getCrypto } from '../../../service/business-logic/crypto';
import { getImdb } from '../../../service/business-logic/imdb';
import { getMovieStreaming } from '../../../service/business-logic/justwatch';
import { getKnasta } from '../../../service/business-logic/knasta';
import { getPingReply } from '../../../service/business-logic/ping';
import { getSolotodo } from '../../../service/business-logic/solotodo';
import { getSteamGame } from '../../../service/business-logic/steam';
import { getStock } from '../../../service/business-logic/stock';
import { getTeleton } from '../../../service/business-logic/teleton';
import { getWeather } from '../../../service/business-logic/weather';
import { fakeCommandInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/crypto');
vi.mock('../../../service/business-logic/imdb');
vi.mock('../../../service/business-logic/justwatch');
vi.mock('../../../service/business-logic/knasta');
vi.mock('../../../service/business-logic/ping');
vi.mock('../../../service/business-logic/solotodo');
vi.mock('../../../service/business-logic/steam');
vi.mock('../../../service/business-logic/stock');
vi.mock('../../../service/business-logic/teleton');
vi.mock('../../../service/business-logic/weather');

interface Reply {
  content?: string;
  embeds?: { toJSON: () => Record<string, unknown> }[];
  components?: { toJSON: () => { components: Record<string, unknown>[] } }[];
}

/** Runs a command and gives back what it answered. */
async function answer(
  command: { execute: (interaction: never) => Promise<unknown> },
  search = 'x',
): Promise<Reply> {
  const { interaction, editReply } = fakeCommandInteraction({ search });
  await command.execute(interaction as never);
  return (editReply.mock.calls as unknown as [Reply][])[0]?.[0] ?? {};
}

const market = {
  title: 'Título',
  url: 'https://x.cl',
  description: 'Desc',
  color: 1,
  fields: [{ name: 'a', value: 'b' }],
  source: 'Fuente',
};

beforeEach(() => {
  vi.mocked(getCrypto).mockResolvedValue(market);
  vi.mocked(getStock).mockResolvedValue(market);
  vi.mocked(getSolotodo).mockResolvedValue({ ...market, url: undefined });
  vi.mocked(getKnasta).mockResolvedValue(market);
});

describe('market and shopping commands', () => {
  it.each([
    ['crypto', crypto, getCrypto],
    ['stock', stock, getStock],
    ['solotodo', solotodo, getSolotodo],
    ['knasta', knasta, getKnasta],
  ])(
    '[ERROR] /%s lets the error of the business logic go through',
    async (_, command, getter) => {
      vi.mocked(
        getter as unknown as (query: string) => Promise<unknown>,
      ).mockRejectedValue(new Error('down'));
      const { interaction, editReply } = fakeCommandInteraction();

      await expect(command.execute(interaction)).rejects.toThrow('down');
      expect(editReply).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['crypto', crypto, getCrypto],
    ['stock', stock, getStock],
    ['solotodo', solotodo, getSolotodo],
    ['knasta', knasta, getKnasta],
  ])(
    '[SUCCESS] /%s looks up the text and answers with an embed',
    async (_, command, getter) => {
      const reply = await answer(command, 'copec');

      expect(getter).toHaveBeenCalledWith('copec');
      expect(reply.embeds).toHaveLength(1);
      expect(reply.embeds?.[0]?.toJSON()).toMatchObject({
        title: 'Título',
        footer: { text: 'Fuente' },
      });
    },
  );
});

describe('/ping', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getPingReply).mockRejectedValue(new Error('down'));
    const { interaction } = fakeCommandInteraction();

    await expect(ping.execute(interaction)).rejects.toThrow('down');
  });

  it('[SUCCESS] answers with the joke and a gif', async () => {
    vi.mocked(getPingReply).mockResolvedValue({
      text: 'Pong! (5 ms)',
      gif: 'https://g/x.gif',
    });
    const { interaction, editReply } = fakeCommandInteraction();
    Object.assign(interaction, { createdTimestamp: Date.now() - 5 });

    await ping.execute(interaction);

    const reply = (editReply.mock.calls as unknown as [Reply][])[0]?.[0];
    expect(reply?.content).toBe('Pong! (5 ms)');
    expect(reply?.embeds?.[0]?.toJSON()).toMatchObject({
      image: { url: 'https://g/x.gif' },
    });
    expect(vi.mocked(getPingReply).mock.calls[0]?.[0]).toBeGreaterThanOrEqual(
      5,
    );
  });

  it('[SUCCESS] answers without an embed when there is no gif', async () => {
    vi.mocked(getPingReply).mockResolvedValue({ text: 'Pong!' });
    const reply = await answer(ping);

    expect(reply.embeds).toEqual([]);
  });
});

describe('/teleton', () => {
  const base = {
    amount: '$1.000',
    updatedAt: '<t:1:f>',
    updatedAgo: '<t:1:R>',
  };

  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getTeleton).mockRejectedValue(new Error('down'));
    const { interaction } = fakeCommandInteraction();

    await expect(teleton.execute(interaction)).rejects.toThrow('down');
  });

  it('[SUCCESS] shows the total alone when there is no goal', async () => {
    vi.mocked(getTeleton).mockResolvedValue({ ...base, updatedAgo: undefined });

    const embed = (await answer(teleton)).embeds?.[0]?.toJSON();

    expect(embed?.description).toBe('## $1.000\n🕒 Cómputo al <t:1:f>');
    expect(embed?.fields).toBeUndefined();
  });

  it('[SUCCESS] shows the progress and what remains', async () => {
    vi.mocked(getTeleton).mockResolvedValue({
      ...base,
      goal: { text: '$2.000', percent: 50, bar: '███░', remaining: '$1.000' },
    });

    const embed = (await answer(teleton)).embeds?.[0]?.toJSON();

    expect(embed?.description).toContain('`███░` **50 %**');
    expect(embed?.description).toContain('(<t:1:R>)');
    expect(embed?.fields).toEqual([
      { name: '🎯 Meta: superar', value: '$2.000', inline: true },
      { name: 'Falta', value: '$1.000', inline: true },
    ]);
  });

  it('[SUCCESS] celebrates when the goal is passed', async () => {
    vi.mocked(getTeleton).mockResolvedValue({
      ...base,
      goal: { text: '$2.000', percent: 120, bar: '████' },
    });

    const embed = (await answer(teleton)).embeds?.[0]?.toJSON();

    expect(embed?.fields).toContainEqual({
      name: 'Estado',
      value: '🎉 ¡Meta superada!',
      inline: true,
    });
  });
});

describe('/steam', () => {
  const game = {
    title: 'Hades',
    description: 'Desc',
    price: '$12.495',
    genres: 'Acción',
    developers: 'Supergiant',
    publishers: 'Supergiant Games',
    poster: 'https://cdn/h.jpg',
    website: 'https://store.steampowered.com/app/1',
  };

  it('[SUCCESS] shows the game with its poster and a link to the store', async () => {
    vi.mocked(getSteamGame).mockResolvedValue(game);

    const reply = await answer(steam, 'hades');

    expect(reply.embeds?.[0]?.toJSON()).toMatchObject({
      title: 'Hades',
      url: game.website,
      image: { url: 'https://cdn/h.jpg' },
    });
    expect(reply.components?.[0]?.toJSON().components[0]).toMatchObject({
      label: 'Ver en Steam',
      url: game.website,
    });
  });

  it('[SUCCESS] shows the game without an image when it has none', async () => {
    vi.mocked(getSteamGame).mockResolvedValue({ ...game, poster: undefined });

    expect((await answer(steam)).embeds?.[0]?.toJSON().image).toBeUndefined();
  });
});

describe('/weather', () => {
  const data = {
    cityName: 'Valparaíso, Chile',
    phrase: 'despejado',
    emoji: '☀️',
    color: 0xf5b700,
    image: 'https://g/w.gif',
    temperature: '🔺 23°C · 🔻 9°C',
    windSpeed: '➡️ 12 km/h',
    windGustSpeed: '➡️ 31 km/h',
    precipitation: '10%',
    thunderstorm: 'No',
    uvIndex: '🟠 7 (Alto)',
    website: 'https://open-meteo.com/',
    weatherUrl: 'https://accuweather/x',
  };

  it('[SUCCESS] describes the weather with a link to AccuWeather', async () => {
    vi.mocked(getWeather).mockResolvedValue(data);

    const reply = await answer(weather, 'valparaiso');
    const embed = reply.embeds?.[0]?.toJSON();

    expect(embed?.description).toBe(
      '☀️ El tiempo hoy en **Valparaíso, Chile** está despejado',
    );
    expect(embed?.fields).toHaveLength(6);
    expect(embed?.image).toEqual({ url: 'https://g/w.gif' });
    expect(reply.components?.[0]?.toJSON().components[0]).toMatchObject({
      url: 'https://accuweather/x',
    });
  });

  it('[SUCCESS] has no image when there is no gif', async () => {
    vi.mocked(getWeather).mockResolvedValue({ ...data, image: undefined });

    expect((await answer(weather)).embeds?.[0]?.toJSON().image).toBeUndefined();
  });
});

describe('/imdb', () => {
  const movie = {
    title: 'Fight Club (1999)',
    url: 'https://www.imdb.com/title/tt0137523/',
    description: 'Trama',
    poster: 'https://m/p.jpg',
    fields: [{ name: 'Puntaje', value: '8,8', inline: true }],
    justWatchUrl: 'https://www.justwatch.com/x',
  };

  it('[SUCCESS] shows the card with a button to IMDb and one to JustWatch', async () => {
    vi.mocked(getImdb).mockResolvedValue(movie);

    const reply = await answer(imdb, 'fight club');

    expect(reply.embeds?.[0]?.toJSON()).toMatchObject({
      title: 'Fight Club (1999)',
      description: 'Trama',
      image: { url: 'https://m/p.jpg' },
    });
    expect(
      reply.components?.[0]?.toJSON().components.map(button => button.label),
    ).toEqual(['Ver en IMDb', 'Dónde verla']);
  });

  it('[SUCCESS] shows only the IMDb button, and no plot or poster, when they are unknown', async () => {
    vi.mocked(getImdb).mockResolvedValue({
      ...movie,
      description: undefined,
      poster: undefined,
      justWatchUrl: undefined,
    });

    const reply = await answer(imdb);
    const embed = reply.embeds?.[0]?.toJSON();

    expect(embed?.description).toBeUndefined();
    expect(embed?.image).toBeUndefined();
    expect(reply.components?.[0]?.toJSON().components).toHaveLength(1);
  });
});

describe('/justwatch', () => {
  const movie = {
    title: '¿Dónde ver Fight Club?',
    description: 'Puedes ver Fight Club en: Netflix.',
    poster: 'https://i/p.jpg',
    website: 'https://www.justwatch.com/x',
  };

  it('[SUCCESS] shows where to watch with a link to JustWatch', async () => {
    vi.mocked(getMovieStreaming).mockResolvedValue(movie);

    const reply = await answer(justwatch, 'fight club');

    expect(reply.embeds?.[0]?.toJSON()).toMatchObject({
      title: movie.title,
      url: movie.website,
      image: { url: 'https://i/p.jpg' },
    });
    expect(reply.components?.[0]?.toJSON().components[0]).toMatchObject({
      label: 'Ver en JustWatch',
    });
  });

  it('[SUCCESS] shows no image when the title has no poster', async () => {
    vi.mocked(getMovieStreaming).mockResolvedValue({
      ...movie,
      poster: undefined,
    });

    expect(
      (await answer(justwatch)).embeds?.[0]?.toJSON().image,
    ).toBeUndefined();
  });
});
