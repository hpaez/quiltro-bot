import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { NotFoundError, UpstreamError } from '../../../service/helper/errors';
import { HttpError, http } from '../../../service/helper/http';
import {
  fetchBlueExpressShipment,
  isBlueExpressCode,
} from '../../../service/integrations/tracking';
import { getBlueExpressShipment } from '../../../service/integrations/tracking';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const CODE = '3676291091';

const summary = (overrides: Record<string, unknown> = {}) => ({
  status: 'ok',
  data: {
    macroState: {
      data: {
        traceMacrostates: {
          orderId: Number(CODE),
          macrostates: [
            { title: 'Recibido', message: 'Lo tenemos', isActive: false },
            { title: 'En tránsito', message: 'Viaja', isActive: true },
            { title: 'Entregado', isActive: false },
          ],
        },
      },
    },
    generalInfo: {
      data: {
        promiseDate: '09-04-2026',
        lastDateMovement: '13-11-2026 12:00:00',
        serviceType: 'PRIORITY',
      },
    },
  },
  ...overrides,
});

const history = (overrides: Record<string, unknown> = {}) => ({
  status: 'ok',
  data: {
    traceMicrostates: {
      orderId: CODE,
      microstates: [
        {
          rawDate: '12-11-2026',
          events: [
            {
              title: 'Recibido',
              time: '09:00:00',
              displayLocationName: 'Santiago',
            },
          ],
        },
        {
          rawDate: '13-11-2026',
          events: [
            { title: 'En reparto', time: '10:30:00' },
            { title: 'Sin hora' },
            { time: '11:00:00' },
          ],
        },
        { rawDate: '14-11-2026', events: 'not a list' },
        { events: [] },
      ],
    },
  },
  ...overrides,
});

/** Answers each endpoint; a `null` body stands for a 404 of the site. */
const serve = (answers: { summary?: unknown; history?: unknown }): void => {
  vi.spyOn(http, 'post').mockImplementation((url: string) => {
    const body = url.endsWith('microestado')
      ? answers.history
      : answers.summary;
    if (body === null) {
      return Promise.reject(new HttpError(404));
    }
    if (body instanceof Error) {
      return Promise.reject(body);
    }
    return Promise.resolve({
      data: body,
      status: 200,
      headers: new Headers(),
    } as never);
  });
};

beforeEach(() => {
  clearCache();
});

useLanguage(Language.SpanishLatam);

describe('isBlueExpressCode', () => {
  it.each(['', '1234567', '12345678901', '12345abc90', '3676 291091'])(
    '[ERROR] rejects "%s"',
    code => {
      expect(isBlueExpressCode(code)).toBe(false);
    },
  );

  it.each(['12345678', '3676291091'])('[SUCCESS] accepts "%s"', code => {
    expect(isBlueExpressCode(code)).toBe(true);
  });
});

describe('fetchBlueExpressShipment', () => {
  it.each([
    ['the summary', { summary: null, history: history() }],
    ['the history', { summary: summary(), history: null }],
  ])(
    '[ERROR] says the code is unknown when the site has no %s',
    async (_, answers) => {
      serve(answers);

      await expect(fetchBlueExpressShipment(CODE)).rejects.toBeInstanceOf(
        NotFoundError,
      );
    },
  );

  it('[ERROR] names the code in the not found message', async () => {
    serve({ summary: null, history: null });

    await expect(fetchBlueExpressShipment(CODE)).rejects.toThrow(
      `no conoce el código **${CODE}**`,
    );
  });

  it('[ERROR] fails when the site errors out', async () => {
    serve({ summary: new HttpError(500), history: history() });

    await expect(fetchBlueExpressShipment(CODE)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it.each([
    [
      'a status that is not ok',
      { summary: summary({ status: 'error' }), history: history() },
    ],
    [
      'a history that is not ok',
      { summary: summary(), history: history({ status: 'error' }) },
    ],
    [
      'an answer about another order',
      {
        summary: summary(),
        history: history({
          data: { traceMicrostates: { orderId: '999', microstates: [] } },
        }),
      },
    ],
    [
      'an answer that is not an object',
      { summary: 'oops', history: history() },
    ],
  ])('[ERROR] refuses %s', async (_, answers) => {
    serve(answers);

    await expect(fetchBlueExpressShipment(CODE)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[ERROR] refuses a journey without exactly one active step', async () => {
    const none = summary();
    const trace = none.data.macroState.data.traceMacrostates;
    trace.macrostates = trace.macrostates.map(stage => ({
      ...stage,
      isActive: false,
    }));
    serve({ summary: none, history: history() });

    await expect(fetchBlueExpressShipment(CODE)).rejects.toBeInstanceOf(
      UpstreamError,
    );
  });

  it('[SUCCESS] reads the journey, the dates and the movements, newest first', async () => {
    serve({ summary: summary(), history: history() });

    const shipment = await fetchBlueExpressShipment(CODE);

    expect(shipment).toMatchObject({
      carrier: 'bluex',
      code: CODE,
      promiseDate: '2026-04-09',
      lastMovement: '2026-11-13T15:00:00.000Z',
      serviceType: 'PRIORITY',
      url: `https://www.blue.cl/enviar/seguimiento?n_seguimiento=${CODE}`,
    });
    expect(shipment.stages.map(stage => stage.title)).toEqual([
      'Recibido',
      'En tránsito',
      'Entregado',
    ]);
    expect(shipment.stages[1]).toMatchObject({
      isActive: true,
      isException: false,
    });
    expect(shipment.events).toEqual([
      {
        time: '2026-11-13T13:30:00.000Z',
        title: 'En reparto',
        location: undefined,
      },
      {
        time: '2026-11-12T12:00:00.000Z',
        title: 'Recibido',
        location: 'Santiago',
      },
    ]);
  });

  it('[SUCCESS] leaves out the stages without a title and marks the exceptions', async () => {
    const data = summary();
    data.data.macroState.data.traceMacrostates.macrostates = [
      { title: '', isActive: false },
      { title: 'Fallido', isActive: true, isException: true },
      42,
    ] as never;
    serve({ summary: data, history: history() });

    const { stages } = await fetchBlueExpressShipment(CODE);

    expect(stages).toEqual([
      {
        title: 'Fallido',
        message: undefined,
        isActive: true,
        isException: true,
      },
    ]);
  });

  it('[SUCCESS] works without the general info', async () => {
    const data = summary();
    data.data.generalInfo = undefined as never;
    serve({ summary: data, history: history() });

    const shipment = await fetchBlueExpressShipment(CODE);

    expect(shipment).toMatchObject({
      promiseDate: undefined,
      lastMovement: undefined,
      serviceType: undefined,
    });
  });

  it('[SUCCESS] posts the code to both endpoints', async () => {
    serve({ summary: summary(), history: history() });

    await fetchBlueExpressShipment(CODE);

    expect(http.post).toHaveBeenCalledWith('https://www.blue.cl/api/tracking', {
      os: CODE,
    });
    expect(http.post).toHaveBeenCalledWith(
      'https://www.blue.cl/api/tracking/microestado',
      { os: CODE },
    );
  });
});

describe('getBlueExpressShipment', () => {
  it('[SUCCESS] keeps the shipment for a couple of minutes', async () => {
    serve({ summary: summary(), history: history() });

    await getBlueExpressShipment(CODE);
    await getBlueExpressShipment(CODE);

    expect(http.post).toHaveBeenCalledTimes(2);
  });
});
