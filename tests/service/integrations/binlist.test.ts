import { describe, expect, it, vi } from 'vitest';
import { HttpError, http } from '../../../service/helper/http';
import { lookupBin, parseBin } from '../../../service/integrations/binlist';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** Makes binlist answer with `body` (or fail when it is an Error). */
function serve(body: unknown) {
  return vi
    .spyOn(http, 'get')
    .mockImplementation(() =>
      body instanceof Error
        ? Promise.reject(body)
        : Promise.resolve({ data: body, status: 200, headers: new Headers() }),
    );
}

useLanguage(Language.SpanishLatam);

describe('lookupBin', () => {
  it('[ERROR] says the limit of free requests was reached', async () => {
    serve(new HttpError(429));

    await expect(lookupBin('45717360')).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('límite') as unknown,
    });
  });

  it('[ERROR] fails with a friendly message when binlist fails', async () => {
    serve(new HttpError(500));

    await expect(lookupBin('45717360')).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('binlist.net') as unknown,
    });
  });

  it('[ERROR] fails when the answer is not an object', async () => {
    serve('<html></html>');

    await expect(lookupBin('45717360')).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] says nothing when binlist does not know the BIN', async () => {
    serve(new HttpError(404));

    await expect(lookupBin('000000')).resolves.toBeUndefined();
  });

  it('[SUCCESS] reads the network, type, product, bank and country', async () => {
    const request = serve({
      number: {},
      scheme: 'visa',
      type: 'debit',
      brand: 'Visa Classic/Dankort',
      prepaid: false,
      country: { name: 'Denmark', emoji: '🇩🇰' },
      bank: { name: 'Jyske Bank A/S', url: 'www.jyskebank.dk' },
    });

    await expect(lookupBin('45717360')).resolves.toEqual({
      scheme: 'visa',
      type: 'debit',
      brand: 'Visa Classic/Dankort',
      prepaid: false,
      country: 'Denmark',
      countryEmoji: '🇩🇰',
      bank: 'Jyske Bank A/S',
      bankUrl: 'https://www.jyskebank.dk',
    });
    expect(request).toHaveBeenCalledWith(
      'https://lookup.binlist.net/45717360',
      { headers: { 'accept-version': '3' } },
    );
  });
});

describe('parseBin', () => {
  it('[SUCCESS] leaves out what binlist does not send and keeps full bank links', () => {
    expect(
      parseBin({ prepaid: 'yes', bank: { url: 'https://bank.test' } }),
    ).toEqual({
      scheme: undefined,
      type: undefined,
      brand: undefined,
      prepaid: undefined,
      country: undefined,
      countryEmoji: undefined,
      bank: undefined,
      bankUrl: 'https://bank.test',
    });
  });
});
