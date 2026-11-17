import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { http } from '../../../service/helper/http';
import { getIndicators } from '../../../service/integrations/mindicador';

const date = '2026-11-06T03:00:00.000Z';
const validBody = {
  version: '1.7.0',
  uf: { nombre: 'Unidad de fomento (UF)', fecha: date, valor: 39500.12 },
  dolar: { nombre: 'Dólar observado', fecha: date, valor: 927.34 },
  euro: { nombre: 'Euro', fecha: date, valor: 1080.5 },
  utm: { nombre: 'Unidad Tributaria Mensual (UTM)', fecha: date, valor: 69000 },
};

/** Makes the HTTP client answer with `body`, or fail when it is an Error. */
function answerWith(body: unknown) {
  const request = vi.spyOn(http, 'get');

  if (body instanceof Error) {
    request.mockRejectedValue(body);
  } else {
    request.mockResolvedValue({
      data: body,
      status: 200,
      headers: new Headers(),
    });
  }

  return request;
}

describe('getIndicators', () => {
  beforeEach(() => {
    clearCache();
  });

  it.each([
    ['an indicator is missing', { ...validBody, uf: undefined }],
    [
      'a value is zero',
      { ...validBody, dolar: { ...validBody.dolar, valor: 0 } },
    ],
    [
      'a value is text',
      { ...validBody, dolar: { ...validBody.dolar, valor: '927,34' } },
    ],
    [
      'a date is not a date',
      { ...validBody, euro: { ...validBody.euro, fecha: 'yesterday' } },
    ],
    ['the answer is HTML', '<html>Service unavailable</html>'],
  ])('[ERROR] fails with a friendly message when %s', async (_name, body) => {
    answerWith(body);

    await expect(getIndicators()).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('mindicador.cl') as unknown,
    });
  });

  it('[ERROR] fails with a friendly message when the request fails', async () => {
    answerWith(new Error('socket hang up'));

    await expect(getIndicators()).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] reads UF, dollar, euro and UTM', async () => {
    answerWith(validBody);

    expect(await getIndicators()).toEqual({
      uf: { name: 'Unidad de fomento (UF)', date, value: 39500.12 },
      dolar: { name: 'Dólar observado', date, value: 927.34 },
      euro: { name: 'Euro', date, value: 1080.5 },
      utm: { name: 'Unidad Tributaria Mensual (UTM)', date, value: 69000 },
    });
  });

  it('[SUCCESS] names an indicator by its code when the API sends no name', async () => {
    answerWith({ ...validBody, uf: { fecha: date, valor: 39500.12 } });

    expect((await getIndicators()).uf.name).toBe('uf');
  });

  it('[SUCCESS] asks the API once for several calls', async () => {
    const request = answerWith(validBody);

    await getIndicators();
    await getIndicators();

    expect(request).toHaveBeenCalledTimes(1);
  });
});
