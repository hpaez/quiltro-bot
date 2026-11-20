import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getValorantPlayer } from '../../../service/business-logic/valorant';
import * as command from '../../../service/commands/valorant';
import { getApplicationEmoji } from '../../../service/helper/application-emoji';
import { fakeCommandInteraction } from '../../support/discord';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/valorant');
vi.mock('../../../service/helper/application-emoji');

interface Reply {
  embeds: { toJSON: () => Record<string, unknown> }[];
  files: unknown[];
}

const player = {
  title: 'Jugador#CL1',
  level: '120',
  region: 'LATAM',
  rank: 'Diamante 2',
  rankTier: 20,
  rankIcon: 'https://media/rank.png',
  color: 0x6e3fa3,
  peak: 'Ascendente 1',
  card: 'https://media/card.png',
  website: 'https://tracker.gg/x',
};

/** Runs the command and gives back its reply. */
async function run(): Promise<Reply> {
  const { interaction, editReply } = fakeCommandInteraction({
    search: 'Jugador#CL1',
  });
  Object.assign(interaction, { client: { id: 'client' } });
  await command.execute(interaction);
  const [[reply]] = editReply.mock.calls as unknown as [[Reply]];
  return reply;
}

beforeEach(() => {
  vi.mocked(getValorantPlayer).mockResolvedValue(player);
  vi.mocked(getApplicationEmoji).mockResolvedValue('<:valorant_rank_20:1>');
});

useLanguage(Language.SpanishLatam);

describe('/valorant command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getValorantPlayer).mockRejectedValue(new Error('not found'));
    const { interaction } = fakeCommandInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('not found');
  });

  it('[SUCCESS] asks for a required Riot ID', () => {
    const option = command.data.toJSON().options?.[0] as {
      name: string;
      required?: boolean;
    };

    expect(option).toMatchObject({ name: 'search', required: true });
  });

  it('[SUCCESS] shows the rank with its emoji, and the basic fields', async () => {
    const embed = (await run()).embeds[0]?.toJSON();

    expect(getValorantPlayer).toHaveBeenCalledWith('Jugador#CL1');
    expect(getApplicationEmoji).toHaveBeenCalledWith({
      client: { id: 'client' },
      name: 'valorant_rank_20',
      imageUrl: 'https://media/rank.png',
      hosts: ['valorant-api.com'],
    });
    expect(embed).toMatchObject({
      title: 'Jugador#CL1',
      url: 'https://tracker.gg/x',
      description: '### <:valorant_rank_20:1> Diamante 2',
      thumbnail: { url: 'https://media/card.png' },
    });
    expect((embed?.fields as unknown[]).length).toBe(3);
  });

  it('[SUCCESS] shows a trophy when the rank emoji is not available', async () => {
    vi.mocked(getApplicationEmoji).mockResolvedValue(undefined);

    expect((await run()).embeds[0]?.toJSON().description).toBe(
      '### 🏆 Diamante 2',
    );
  });

  it('[SUCCESS] adds the record, ranking and shields when the API has them', async () => {
    vi.mocked(getValorantPlayer).mockResolvedValue({
      ...player,
      record: '100 · 55 % victorias',
      leaderboard: '#1.234',
      shields: '3',
    });

    const names = (
      (await run()).embeds[0]?.toJSON().fields as { name: string }[]
    ).map(field => field.name);

    expect(names).toEqual([
      '⭐ Mejor rango',
      '🎖️ Nivel',
      '📍 Región',
      '📊 Partidas competitivas',
      '🏅 Ranking regional',
      '🛡️ Escudos de rango',
    ]);
  });

  it('[SUCCESS] attaches the map banner when there is one', async () => {
    vi.mocked(getValorantPlayer).mockResolvedValue({
      ...player,
      image: Buffer.from('jpg'),
    });

    const reply = await run();

    expect(reply.files).toHaveLength(1);
    expect((reply.embeds[0]?.toJSON().image as { url: string }).url).toBe(
      'attachment://valorant-map.jpg',
    );
  });

  it('[SUCCESS] sends no files when there is no banner', async () => {
    const reply = await run();

    expect(reply.files).toEqual([]);
    expect(reply.embeds[0]?.toJSON().image).toBeUndefined();
  });
});
