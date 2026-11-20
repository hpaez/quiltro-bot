import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Tracking from '../../../service/integrations/tracking';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { getBlueExpressShipment } from '../../../service/integrations/tracking';
import type {
  Shipment,
  ShipmentStage,
} from '../../../service/integrations/types/tracking.types';
import { getShipmentInfo } from '../../../service/business-logic/tracking';
import { Carrier } from '../../../service/integrations/types/tracking.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/tracking', async importOriginal => ({
  ...(await importOriginal<typeof Tracking>()),
  getBlueExpressShipment: vi.fn(),
}));

const stage = (title: string, state: Partial<ShipmentStage> = {}) => ({
  title,
  isActive: false,
  isException: false,
  ...state,
});

const shipment: Shipment = {
  carrier: Carrier.BlueExpress,
  code: '3676291091',
  stages: [
    stage('Admitido'),
    stage('En tránsito', { isActive: true, message: 'Va en camino' }),
    stage('Entregado'),
  ],
  promiseDate: '2026-11-10',
  lastMovement: '2026-11-07T12:00:00.000Z',
  serviceType: 'PRIORITY',
  events: [
    {
      time: '2026-11-07T12:00:00.000Z',
      title: 'En ruta',
      location: 'Santiago',
    },
    { time: '2026-11-06T09:00:00.000Z', title: 'Recibido' },
  ],
  url: 'https://www.blue.cl/seguimiento/?n_seguimiento=3676291091',
};

beforeEach(() => {
  vi.mocked(getBlueExpressShipment).mockResolvedValue(shipment);
});

useLanguage(Language.SpanishLatam);

describe('getShipmentInfo', () => {
  it.each(['abc', '123', '12345678901', ''])(
    '[ERROR] rejects "%s" without calling Blue Express',
    async code => {
      await expect(getShipmentInfo(code)).rejects.toBeInstanceOf(UserError);
      expect(getBlueExpressShipment).not.toHaveBeenCalled();
    },
  );

  it('[ERROR] lets the not found error reach the user', async () => {
    vi.mocked(getBlueExpressShipment).mockRejectedValue(
      new NotFoundError('unknown code'),
    );

    await expect(getShipmentInfo('3676291091')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('[SUCCESS] describes a shipment on its way', async () => {
    const info = await getShipmentInfo('3676291091');

    expect(info).toMatchObject({
      code: '3676291091',
      status: 'En tránsito',
      message: 'Va en camino',
      health: 'moving',
      promised: '10-11-2026',
      service: 'Priority',
      url: shipment.url,
    });
    expect(info.stages).toBe('✅ Admitido\n🔵 **En tránsito**\n⚪ Entregado');
  });

  it('[SUCCESS] leaves out the last movement and the service when Blue Express does not send them', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      lastMovement: undefined,
      serviceType: undefined,
    });

    const info = await getShipmentInfo('3676291091');

    expect(info.lastMovement).toBeUndefined();
    expect(info.service).toBeUndefined();
  });

  it('[SUCCESS] lists the movements, with the place when there is one', async () => {
    const { events } = await getShipmentInfo('3676291091');

    expect(events).toHaveLength(2);
    expect(events[0]).toContain('**En ruta** · Santiago');
    expect(events[1]).toContain('**Recibido**');
    expect(events[1]).not.toContain('·  ');
  });

  it('[SUCCESS] shows only the latest five movements', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      events: Array.from({ length: 9 }, (_, index) => ({
        time: '2026-11-07T12:00:00.000Z',
        title: `Movement ${index}`,
      })),
    });

    const { events } = await getShipmentInfo('3676291091');

    expect(events).toHaveLength(5);
  });

  it('[SUCCESS] marks a delivered shipment and hides the promised date', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      stages: [
        stage('Admitido'),
        stage('En tránsito'),
        stage('Entregado', { isActive: true }),
      ],
    });

    const info = await getShipmentInfo('3676291091');

    expect(info.health).toBe('delivered');
    expect(info.promised).toBeUndefined();
    expect(info.stages).toContain('✅ **Entregado**');
  });

  it('[SUCCESS] marks a shipment with a problem', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      stages: [
        stage('Admitido'),
        stage('Entrega fallida', { isActive: true, isException: true }),
        stage('Entregado'),
      ],
    });

    const info = await getShipmentInfo('3676291091');

    expect(info.health).toBe('exception');
    expect(info.stages).toContain('⚠️ **Entrega fallida**');
  });

  it('[SUCCESS] ignores spaces and dashes in the code', async () => {
    await getShipmentInfo(' 3676-2910 91 ');

    expect(getBlueExpressShipment).toHaveBeenCalledWith('3676291091');
  });
});

describe('getShipmentInfo with unusual shipments', () => {
  it('[ERROR] fails loudly when the shipment has no active stage', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      stages: [stage('Admitido'), stage('En tránsito')],
    });

    await expect(getShipmentInfo('3676291091')).rejects.toThrow('active stage');
  });

  it('[SUCCESS] shows fewer movements when they would not fit in a field of the embed', async () => {
    vi.mocked(getBlueExpressShipment).mockResolvedValue({
      ...shipment,
      events: Array.from({ length: 5 }, (_, index) => ({
        time: '2026-11-07T12:00:00.000Z',
        title: `Movimiento ${index} ${'x'.repeat(150)}`,
        location: 'Santiago',
      })),
    });

    const { events } = await getShipmentInfo('3676291091');

    expect(events.length).toBeGreaterThan(0);
    expect(events.length).toBeLessThan(5);
    expect(events.join('\n').length).toBeLessThanOrEqual(1024);
  });
});
