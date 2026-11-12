import { describe, expect, it, vi } from 'vitest';
import { getLatestEarthquakes } from '../../../service/business-logic/earthquake';
import * as command from '../../../service/commands/earthquake';
import { buildEarthquakesEmbed } from '../../../service/commands/embeds/earthquake';
import { EarthquakeSource } from '../../../service/integrations/types/earthquake.types';
import { fakeOptionsInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/earthquake');

const quakes = (maxMagnitude: number) => ({
  title: 'Últimos sismos',
  maxMagnitude,
  items: [
    { title: 'M 4.5 · Coquimbo', lines: ['Hace 2 horas', 'Profundidad 30 km'] },
  ],
  source: 'Datos de USGS',
});

describe('/earthquake command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getLatestEarthquakes).mockRejectedValue(new Error('down'));
    const { interaction } = fakeOptionsInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('down');
  });

  it('[SUCCESS] offers both sources and a limited magnitude', () => {
    const options = command.data.toJSON().options as {
      name: string;
      choices?: unknown[];
      min_value?: number;
      max_value?: number;
    }[];

    expect(options[0]).toMatchObject({ name: 'source' });
    expect(options[0]?.choices).toHaveLength(2);
    expect(options[1]).toMatchObject({
      name: 'min_magnitude',
      min_value: 0,
      max_value: 9.9,
    });
  });

  it('[SUCCESS] reads the USGS with its own minimum when the user chooses nothing', async () => {
    vi.mocked(getLatestEarthquakes).mockResolvedValue(quakes(4.5));
    const { interaction, editReply } = fakeOptionsInteraction();

    await command.execute(interaction);

    expect(getLatestEarthquakes).toHaveBeenCalledWith(
      EarthquakeSource.Usgs,
      undefined,
    );
    expect(editReply).toHaveBeenCalledTimes(1);
  });

  it('[SUCCESS] reads the CSN with the minimum the user chose', async () => {
    vi.mocked(getLatestEarthquakes).mockResolvedValue(quakes(4.5));
    const { interaction } = fakeOptionsInteraction({
      source: EarthquakeSource.Csn,
      min_magnitude: 3.5,
    });

    await command.execute(interaction);

    expect(getLatestEarthquakes).toHaveBeenCalledWith(
      EarthquakeSource.Csn,
      3.5,
    );
  });

  it('[SUCCESS] falls back to the USGS for a source it does not know', async () => {
    vi.mocked(getLatestEarthquakes).mockResolvedValue(quakes(4.5));
    const { interaction } = fakeOptionsInteraction({ source: 'weird' });

    await command.execute(interaction);

    expect(getLatestEarthquakes).toHaveBeenCalledWith(
      EarthquakeSource.Usgs,
      undefined,
    );
  });
});

describe('buildEarthquakesEmbed', () => {
  it.each([
    [3.9, 0x2ecc71],
    [4, 0xf1c40f],
    [4.9, 0xf1c40f],
    [5, 0xe67e22],
    [5.9, 0xe67e22],
    [6, 0xe74c3c],
    [8, 0xe74c3c],
  ])('[SUCCESS] colors a biggest magnitude of %s', (magnitude, color) => {
    expect(buildEarthquakesEmbed(quakes(magnitude)).toJSON().color).toBe(color);
  });

  it('[SUCCESS] shows a field for each earthquake with its source', () => {
    const embed = buildEarthquakesEmbed(quakes(4.5)).toJSON();

    expect(embed.title).toBe('🌋 Últimos sismos');
    expect(embed.fields).toEqual([
      { name: 'M 4.5 · Coquimbo', value: 'Hace 2 horas\nProfundidad 30 km' },
    ]);
    expect(embed.footer?.text).toBe('Datos de USGS');
  });
});
