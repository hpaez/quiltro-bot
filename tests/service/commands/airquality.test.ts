import { describe, expect, it, vi } from 'vitest';
import { getAirQuality } from '../../../service/business-logic/air-quality';
import * as command from '../../../service/commands/airquality';
import { buildAirQualityEmbed } from '../../../service/commands/embeds/airquality';
import { fakeCommandInteraction } from '../../support/discord';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/air-quality');

const data = {
  place: 'Santiago, Chile',
  description: 'Calidad **Buena**',
  color: 0x2ecc71,
  pollutants: [{ title: 'MP 2,5', value: '**12 µg/m³**' }],
  measuredAt: '<t:1:R>',
  source: 'Datos de Open-Meteo',
};

useLanguage(Language.SpanishLatam);

describe('/airquality command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getAirQuality).mockRejectedValue(new Error('down'));
    const { interaction, editReply } = fakeCommandInteraction();

    await expect(command.execute(interaction)).rejects.toThrow('down');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] answers with the embed of the place', async () => {
    vi.mocked(getAirQuality).mockResolvedValue(data);
    const { interaction, editReply } = fakeCommandInteraction({
      search: 'santiago',
    });

    await command.execute(interaction);

    expect(getAirQuality).toHaveBeenCalledWith('santiago');
    const reply = (
      editReply.mock.calls as unknown as [{ embeds: unknown[] }][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
  });
});

describe('buildAirQualityEmbed', () => {
  it('[SUCCESS] shows the place, the pollutants, the hour and the source', () => {
    const embed = buildAirQualityEmbed(data).toJSON();

    expect(embed.title).toBe('🌬️ Calidad del aire · Santiago, Chile');
    expect(embed.description).toBe(
      'Calidad **Buena**\n🕒 Estimación de <t:1:R>',
    );
    expect(embed.fields).toEqual([
      { name: 'MP 2,5', value: '**12 µg/m³**', inline: true },
    ]);
    expect(embed.footer?.text).toBe('Datos de Open-Meteo');
  });
});
