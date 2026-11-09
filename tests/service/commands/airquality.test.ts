import { describe, expect, it, vi } from 'vitest';
import { getAirQuality } from '../../../service/business-logic/air-quality';
import * as command from '../../../service/commands/airquality';
import {
  buildAirQualityEmbed,
  buildAirQualityLinkRow,
} from '../../../service/commands/embeds/airquality';
import { fakeCommandInteraction } from '../../support/discord';

vi.mock('../../../service/business-logic/air-quality');

const data = {
  place: 'Santiago',
  description: 'Calidad **Buena**',
  color: 0x2ecc71,
  pollutants: [{ title: 'PM2.5', value: '12 µg/m³' }],
  measuredAt: '<t:1:R>',
  url: 'https://sinca.mma.gob.cl/x',
  source: 'Fuente: SINCA',
};

describe('/airquality command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getAirQuality).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeCommandInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] answers with the embed and a button to the station', async () => {
    vi.mocked(getAirQuality).mockResolvedValue(data);
    const { interaction, editReply } = fakeCommandInteraction({
      search: 'santiago',
    });

    await command.execute(interaction);

    expect(getAirQuality).toHaveBeenCalledWith('santiago');
    const reply = (
      editReply.mock.calls as unknown as [
        { embeds: unknown[]; components: unknown[] },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components).toHaveLength(1);
  });

  it('[SUCCESS] answers without buttons when the data has no station page', async () => {
    vi.mocked(getAirQuality).mockResolvedValue({ ...data, url: undefined });
    const { interaction, editReply } = fakeCommandInteraction();

    await command.execute(interaction);

    const reply = (
      editReply.mock.calls as unknown as [{ components: unknown[] }][]
    )[0]?.[0];
    expect(reply?.components).toEqual([]);
  });
});

describe('buildAirQualityEmbed', () => {
  it('[SUCCESS] shows the place, the measurements and the time, linking to the station', () => {
    const embed = buildAirQualityEmbed(data).toJSON();

    expect(embed.title).toBe('🌬️ Calidad del aire · Santiago');
    expect(embed.description).toBe(
      'Calidad **Buena**\n🕒 Última medición <t:1:R>',
    );
    expect(embed.fields).toEqual([
      { name: 'PM2.5', value: '12 µg/m³', inline: true },
    ]);
    expect(embed.url).toBe('https://sinca.mma.gob.cl/x');
    expect(embed.footer?.text).toBe('Fuente: SINCA');
  });

  it('[SUCCESS] has no link when there is no station page', () => {
    expect(
      buildAirQualityEmbed({ ...data, url: undefined }).toJSON().url,
    ).toBeUndefined();
  });
});

describe('buildAirQualityLinkRow', () => {
  it('[SUCCESS] makes a button to SINCA when there is a page', () => {
    expect(buildAirQualityLinkRow(data)?.toJSON().components[0]).toMatchObject({
      label: 'Ver en SINCA',
      url: data.url,
    });
  });

  it('[SUCCESS] makes nothing when there is no page', () => {
    expect(buildAirQualityLinkRow({ ...data, url: undefined })).toBeUndefined();
  });
});
