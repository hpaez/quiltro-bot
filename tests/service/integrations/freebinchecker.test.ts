import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCache } from '../../../service/helper/cache';
import { HttpError, http } from '../../../service/helper/http';
import {
  bankPageUrl,
  getBankBins,
  parseBankBins,
} from '../../../service/integrations/freebinchecker';
import { ChileanBank } from '../../../service/integrations/types/freebinchecker.types';

vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const PAGE = `<html><body>
  <div id="cont2"></div>
  <div class="table-responsive mt-4"><table>
    <thead><tr><th>BIN</th><th>Network</th><th>Type</th><th>Level</th></tr></thead>
    <tbody>
      <tr><td><a>407401</a></td><td><a>VISA</a></td><td><a>credit</a></td><td><a>CORPORATE</a></td></tr>
      <tr><td><a>415283</a></td><td>VISA</td><td></td><td></td></tr>
      <tr><td>Publicidad</td><td>x</td></tr>
    </tbody>
  </table></div>
</body></html>`;

/** Makes the site answer with `body` (or fail when it is an Error). */
function serve(body: unknown) {
  return vi
    .spyOn(http, 'get')
    .mockImplementation(() =>
      body instanceof Error
        ? Promise.reject(body)
        : Promise.resolve({ data: body, status: 200, headers: new Headers() }),
    );
}

beforeEach(() => {
  clearCache();
});

describe('parseBankBins', () => {
  it.each([
    ['the answer is not text', { a: 1 }],
    ['the page has no table of BINs', '<html><table></table></html>'],
  ])('[ERROR] fails when %s', (_name, body) => {
    expect(() => parseBankBins(body)).toThrow();
  });

  it('[SUCCESS] reads each BIN with its network, type and level, skipping other rows', () => {
    expect(parseBankBins(PAGE)).toEqual([
      { bin: '407401', scheme: 'VISA', type: 'credit', level: 'CORPORATE' },
      { bin: '415283', scheme: 'VISA', type: undefined, level: undefined },
    ]);
  });
});

describe('getBankBins', () => {
  it('[ERROR] fails with a friendly message when the site fails', async () => {
    serve(new HttpError(503));

    await expect(getBankBins(ChileanBank.Chile)).rejects.toMatchObject({
      name: 'UpstreamError',
      message: expect.stringContaining('freebinchecker.com') as unknown,
    });
  });

  it('[ERROR] fails when the main page of the bank fails, even if the others answer', async () => {
    vi.spyOn(http, 'get').mockImplementation(url =>
      url.includes('banco-santander-chile')
        ? Promise.reject(new HttpError(503))
        : Promise.resolve({ data: PAGE, status: 200, headers: new Headers() }),
    );

    await expect(getBankBins(ChileanBank.Santander)).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[ERROR] still fails with a friendly message when the main page fails without a reason', async () => {
    vi.spyOn(http, 'get').mockImplementation(() =>
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      Promise.reject(undefined),
    );

    await expect(getBankBins(ChileanBank.Chile)).rejects.toMatchObject({
      name: 'UpstreamError',
    });
  });

  it('[SUCCESS] joins every page of a bank without repeating BINs, and skips the extra pages that fail', async () => {
    const pageWith = (rows: string[]): string =>
      PAGE.replace(
        /<tbody>[\s\S]*<\/tbody>/,
        `<tbody>${rows.map(bin => `<tr><td>${bin}</td><td>VISA</td><td>debit</td><td>CLASSIC</td></tr>`).join('')}</tbody>`,
      );
    const request = vi.spyOn(http, 'get').mockImplementation(url => {
      if (url.includes('chile_santander-')) {
        return Promise.reject(new HttpError(500));
      }
      const rows = url.includes('banco-santander-chile')
        ? ['520000', '410000']
        : ['410000', '300000'];
      return Promise.resolve({
        data: pageWith(rows),
        status: 200,
        headers: new Headers(),
      });
    });

    const bins = await getBankBins(ChileanBank.Santander);

    expect(request).toHaveBeenCalledTimes(3);
    expect(bins.map(item => item.bin)).toEqual(['300000', '410000', '520000']);
  });

  it('[SUCCESS] reads the page of the bank once for several calls', async () => {
    const request = serve(PAGE);

    await getBankBins(ChileanBank.Chile);
    await getBankBins(ChileanBank.Chile);

    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      'https://www.freebinchecker.com/chile_banco-de-chile-bin-list-bank?hl=es',
    );
  });
});

describe('bankPageUrl', () => {
  it('[SUCCESS] has a page for every bank', () => {
    for (const bank of Object.values(ChileanBank)) {
      expect(bankPageUrl(bank)).toMatch(
        /^https:\/\/www\.freebinchecker\.com\/chile_.+-bin-list-bank\?hl=es$/,
      );
    }
  });
});
