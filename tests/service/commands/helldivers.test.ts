import { describe, expect, it, vi } from 'vitest';
import {
  getHelldiversFronts,
  getHelldiversStation,
  getHelldiversStatus,
} from '../../../service/business-logic/helldivers';
import * as command from '../../../service/commands/helldivers';
import {
  buildFrontsEmbed,
  buildOrdersEmbed,
  buildStationEmbed,
} from '../../../service/commands/embeds/helldivers';
import { fakeOptionsInteraction } from '../../support/discord';
import { StationActionState } from '../../../service/integrations/types/helldivers.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/helldivers');

const order = {
  title: 'Defender Super Tierra',
  briefing: 'Línea 1\nLínea 2',
  objectives: '▫️ Liberar Meridia',
  reward: '50 medallas',
  expires: '<t:1:R>',
  isComplete: false,
};

useLanguage(Language.SpanishLatam);

describe('/helldivers command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getHelldiversStatus).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeOptionsInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] offers the three views', () => {
    const option = command.data.toJSON().options?.[0] as {
      choices?: { value: string }[];
    };

    expect(option.choices?.map(choice => choice.value)).toEqual([
      'orders',
      'campaigns',
      'station',
    ]);
  });

  it('[SUCCESS] shows the Major Orders by default', async () => {
    vi.mocked(getHelldiversStatus).mockResolvedValue({
      orders: [order],
      players: '1.234',
    });
    const { interaction, editReply } = fakeOptionsInteraction();

    await command.execute(interaction);

    expect(getHelldiversStatus).toHaveBeenCalled();
    expect(editReply).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] shows the fronts when the user asks for campaigns', async () => {
    vi.mocked(getHelldiversFronts).mockResolvedValue({
      fronts: [],
      players: '10',
    });
    const { interaction, editReply } = fakeOptionsInteraction({
      actions: 'campaigns',
    });

    await command.execute(interaction);

    expect(getHelldiversFronts).toHaveBeenCalled();
    expect(getHelldiversStatus).not.toHaveBeenCalled();
    expect(editReply).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] shows the station when the user asks for it', async () => {
    vi.mocked(getHelldiversStation).mockResolvedValue({ actions: [] });
    const { interaction, editReply } = fakeOptionsInteraction({
      actions: 'station',
    });

    await command.execute(interaction);

    expect(getHelldiversStation).toHaveBeenCalled();
    expect(editReply).toHaveBeenCalledTimes(1);
  });
});

describe('buildOrdersEmbed', () => {
  it('[SUCCESS] says there are no orders when none was issued', () => {
    const embed = buildOrdersEmbed({ orders: [], players: '5' }).toJSON();

    expect(embed.description).toContain('no ha emitido ninguna Orden Mayor');
    expect(embed.footer?.text).toBe(
      '👥 5 Helldivers en combate · Datos de helldivers2.dev',
    );
  });

  it('[SUCCESS] writes each order with its story as a quote, objectives, reward and deadline', () => {
    const embed = buildOrdersEmbed({
      orders: [order],
      players: '5',
      image: 'https://img/x.jpg',
    }).toJSON();

    expect(embed.title).toBe('Órdenes Mayores');
    expect(embed.image?.url).toBe('https://img/x.jpg');
    expect(embed.description).toBe(
      [
        '### 📜 Defender Super Tierra',
        '> Línea 1\n> Línea 2',
        '▫️ Liberar Meridia',
        '🎖️ 50 medallas  ·  ⏳ Termina <t:1:R>',
      ].join('\n'),
    );
  });

  it('[SUCCESS] marks a completed order and leaves out an empty story and a missing reward', () => {
    const embed = buildOrdersEmbed({
      orders: [{ ...order, isComplete: true, briefing: '', reward: undefined }],
      players: '5',
    }).toJSON();

    expect(embed.description).toBe(
      [
        '### ✅ Defender Super Tierra',
        '▫️ Liberar Meridia',
        '⏳ Termina <t:1:R>',
      ].join('\n'),
    );
    expect(embed.image).toBeUndefined();
  });

  it('[SUCCESS] never passes the length Discord allows', () => {
    const embed = buildOrdersEmbed({
      orders: Array.from({ length: 5 }, () => ({
        ...order,
        briefing: 'x'.repeat(1500),
      })),
      players: '5',
    }).toJSON();

    expect(embed.description?.length).toBeLessThanOrEqual(4096);
  });
});

describe('buildFrontsEmbed', () => {
  it('[SUCCESS] says there is no front when there is none, with only the source in the footer', () => {
    const embed = buildFrontsEmbed({ fronts: [], players: '0' }).toJSON();

    expect(embed.description).toBe('No hay ningún frente activo por ahora.');
    expect(embed.footer?.text).toBe('Datos de helldivers2.dev');
  });

  it('[SUCCESS] ranks the fronts with a mark, the enemy icon, sector and progress', () => {
    const embed = buildFrontsEmbed({
      fronts: [
        {
          name: 'Meridia',
          sector: 'Sector Alfa',
          enemy: '🤖 Autómatas',
          progress: '40 %',
          players: '1.000',
        },
        {
          name: 'Hellmire',
          sector: 'Sector Beta',
          enemy: '🪲 Terminids',
          progress: '10 %',
          players: '500',
        },
      ],
      players: '1.500',
      image: 'https://img/x.jpg',
    }).toJSON();

    expect(embed.description).toBe(
      '🥇 🤖 **Meridia** · Sector Alfa\n40 %  ·  👥 1.000\n\n🥈 🪲 **Hellmire** · Sector Beta\n10 %  ·  👥 500',
    );
    expect(embed.footer?.text).toBe(
      '👥 1.500 Helldivers en combate · Datos de helldivers2.dev',
    );
    expect(embed.image?.url).toBe('https://img/x.jpg');
  });

  it('[SUCCESS] uses a plain mark after the eighth front', () => {
    const fronts = Array.from({ length: 9 }, (_, index) => ({
      name: `P${index}`,
      sector: 'S',
      enemy: '🤖 A',
      progress: '1 %',
      players: '1',
    }));

    expect(
      buildFrontsEmbed({ fronts, players: '9' }).toJSON().description,
    ).toContain('▪️ 🤖 **P8**');
  });
});

describe('buildStationEmbed', () => {
  it('[SUCCESS] says the station is not available when there is no data', () => {
    expect(buildStationEmbed({ actions: [] }).toJSON().description).toBe(
      'La Estación Espacial no está disponible por ahora.',
    );
  });

  it('[SUCCESS] shows the planet, the vote and the actions with their state, and the sources', () => {
    const embed = buildStationEmbed({
      image: 'https://img/x.jpg',
      planet: 'Super Tierra',
      electionEnds: '<t:2:R>',
      actions: [
        {
          name: 'Escudo',
          description: 'Protege',
          state: StationActionState.Active,
          endsAt: '<t:3:R>',
        },
        {
          name: 'Cañón',
          description: '',
          state: StationActionState.Cooldown,
          endsAt: '<t:4:R>',
        },
        {
          name: 'Radar',
          description: 'Detecta',
          state: StationActionState.Preparing,
        },
      ],
    }).toJSON();

    expect(embed.description).toBe(
      '📍 Sobre **Super Tierra**\n🗳️ La votación termina <t:2:R>',
    );
    expect(embed.fields).toEqual([
      { name: '🟢 Escudo', value: 'Protege\n⏳ Termina <t:3:R>' },
      { name: '🔴 Cañón', value: 'Sin descripción\n🔄 Disponible <t:4:R>' },
      { name: '🟡 Radar', value: 'Detecta' },
    ]);
    expect(embed.footer?.text).toBe('Datos de helldivers2.dev');
  });

  it('[SUCCESS] shows only the actions when the planet is unknown', () => {
    const embed = buildStationEmbed({
      actions: [
        {
          name: 'Radar',
          description: 'Detecta',
          state: StationActionState.Preparing,
        },
      ],
    }).toJSON();

    expect(embed.description).toBeUndefined();
    expect(embed.fields).toHaveLength(1);
  });

  it('[SUCCESS] shows at most 25 actions of at most 1024 characters', () => {
    const embed = buildStationEmbed({
      planet: 'Tierra',
      actions: Array.from({ length: 30 }, (_, index) => ({
        name: `A${index}`,
        description: 'x'.repeat(2000),
        state: StationActionState.Active,
        endsAt: '<t:1:R>',
      })),
    }).toJSON();

    expect(embed.fields).toHaveLength(25);
    expect(embed.fields?.[0]?.value.length).toBeLessThanOrEqual(1024);
  });
});
