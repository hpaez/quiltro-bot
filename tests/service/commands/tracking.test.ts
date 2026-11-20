import { describe, expect, it, vi } from 'vitest';
import { getShipmentInfo } from '../../../service/business-logic/tracking';
import * as command from '../../../service/commands/tracking';
import {
  buildTrackingEmbed,
  buildTrackingRow,
} from '../../../service/commands/embeds/tracking';
import { fakeOptionsInteraction } from '../../support/discord';
import { ShipmentHealth } from '../../../service/business-logic/types/tracking.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/tracking');

const shipment = {
  carrier: 'Blue Express',
  code: '3676291091',
  status: 'En tránsito',
  health: ShipmentHealth.Moving,
  stages: '✅ Recibido → 🚚 En camino',
  events: [],
  url: 'https://www.blue.cl/seguimiento?n_seguimiento=3676291091',
  source: 'Datos de Blue Express',
};

useLanguage(Language.SpanishLatam);

describe('/tracking command', () => {
  it('[ERROR] lets the error go through', async () => {
    vi.mocked(getShipmentInfo).mockRejectedValue(new Error('bad code'));
    const { interaction, editReply } = fakeOptionsInteraction({ code: 'x' });

    await expect(command.execute(interaction)).rejects.toThrow('bad code');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] asks for a required code of limited length', () => {
    const option = command.data.toJSON().options?.[0] as {
      required?: boolean;
      max_length?: number;
    };

    expect(option.required).toBe(true);
    expect(option.max_length).toBe(30);
  });

  it('[SUCCESS] looks the code up and answers with the embed and the courier button', async () => {
    vi.mocked(getShipmentInfo).mockResolvedValue(shipment);
    const { interaction, editReply } = fakeOptionsInteraction({
      code: '3676291091',
    });

    await command.execute(interaction);

    expect(getShipmentInfo).toHaveBeenCalledWith('3676291091');
    const reply = (
      editReply.mock.calls as unknown as [
        { embeds: unknown[]; components: unknown[] },
      ][]
    )[0]?.[0];
    expect(reply?.embeds).toHaveLength(1);
    expect(reply?.components).toHaveLength(1);
  });
});

describe('buildTrackingEmbed', () => {
  it.each([
    [ShipmentHealth.Moving, 0x3498db],
    [ShipmentHealth.Delivered, 0x2ecc71],
    [ShipmentHealth.Exception, 0xe67e22],
  ] as const)('[SUCCESS] colors a shipment that is %s', (health, color) => {
    expect(buildTrackingEmbed({ ...shipment, health }).toJSON().color).toBe(
      color,
    );
  });

  it('[SUCCESS] shows the carrier, code, status and stages of a bare shipment', () => {
    const embed = buildTrackingEmbed(shipment).toJSON();

    expect(embed.title).toBe('Blue Express · 3676291091');
    expect(embed.description).toBe('En tránsito');
    expect(embed.fields).toEqual([
      { name: 'Etapas', value: '✅ Recibido → 🚚 En camino' },
    ]);
  });

  it('[SUCCESS] adds the message under the status when there is one', () => {
    expect(
      buildTrackingEmbed({ ...shipment, message: 'Llega pronto' }).toJSON()
        .description,
    ).toBe('**En tránsito**\nLlega pronto');
  });

  it('[SUCCESS] adds the promised date, last movement, service and movements when known', () => {
    const embed = buildTrackingEmbed({
      ...shipment,
      promised: '10-11-2026',
      lastMovement: 'Hace 2 horas',
      service: 'Express',
      events: ['Salió de bodega', 'Llegó a Santiago'],
    }).toJSON();

    expect(embed.fields?.map(field => field.name)).toEqual([
      'Etapas',
      'Entrega estimada',
      'Último movimiento',
      'Servicio',
      'Movimientos',
    ]);
    expect(embed.fields?.at(-1)?.value).toBe(
      'Salió de bodega\nLlegó a Santiago',
    );
    expect(embed.footer?.text).toBe('Datos de Blue Express');
  });
});

describe('buildTrackingRow', () => {
  it('[SUCCESS] makes a button to the page of the courier', () => {
    expect(buildTrackingRow(shipment).toJSON().components[0]).toMatchObject({
      label: 'Ver en Blue Express',
      url: shipment.url,
    });
  });
});
