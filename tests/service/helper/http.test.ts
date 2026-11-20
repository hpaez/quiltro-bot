import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  describeHttpError,
  http,
  HttpError,
} from '../../../service/helper/http';

const fetchMock = vi.fn<typeof fetch>();

/** @returns The address and options of the n-th call to `fetch`. */
const callOf = (index = 0): { url: string; init: RequestInit } => {
  const [url, init] = fetchMock.mock.calls[index] as [string, RequestInit];
  return { url, init };
};

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('http.get', () => {
  it('[ERROR] keeps the text when it looks like JSON but is broken', async () => {
    fetchMock.mockResolvedValue(new Response('{"cut": '));

    expect((await http.get('https://x.test')).data).toBe('{"cut": ');
  });

  it('[ERROR] throws an HttpError with the start of the body when the answer is not 2xx', async () => {
    fetchMock.mockResolvedValue(
      new Response('x'.repeat(1000), { status: 503 }),
    );

    const failure = http.get('https://x.test');

    await expect(failure).rejects.toBeInstanceOf(HttpError);
    await expect(failure).rejects.toMatchObject({ status: 503 });
    const error = (await failure.catch((e: unknown) => e)) as HttpError;
    expect(error.body).toHaveLength(300);
  });

  it('[ERROR] throws an HttpError with an empty body when the body of the error cannot be read', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      text: () => Promise.reject(new Error('stream broken')),
    } as unknown as Response);

    await expect(http.get('https://x.test')).rejects.toMatchObject({
      status: 502,
      body: '',
    });
  });

  it('[ERROR] refuses an answer bigger than 16 MB', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array(16 * 1024 * 1024 + 1)),
    );

    await expect(http.get('https://x.test')).rejects.toThrow(/too big/);
  });

  it('[ERROR] refuses an answer that says it is bigger than 16 MB without reading it', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull: () => {
        throw new Error('the body should not be read');
      },
    });
    fetchMock.mockResolvedValue(
      new Response(body, {
        headers: { 'content-length': String(16 * 1024 * 1024 + 1) },
      }),
    );

    await expect(http.get('https://x.test')).rejects.toThrow(/too big/);
  });

  it('[ERROR] keeps an empty body in the HttpError when the error page is bigger than 16 MB', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array(16 * 1024 * 1024 + 1), { status: 500 }),
    );

    await expect(http.get('https://x.test')).rejects.toMatchObject({
      status: 500,
      body: '',
    });
  });

  it('[SUCCESS] parses a JSON answer', async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));

    const { data, status } = await http.get<{ ok: boolean }>('https://x.test');

    expect(data).toEqual({ ok: true });
    expect(status).toBe(200);
  });

  it('[SUCCESS] keeps the text when the answer is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>hi</html>'));

    expect((await http.get('https://x.test')).data).toBe('<html>hi</html>');
  });

  it('[SUCCESS] reads an answer in another charset', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        Uint8Array.from([
          0x4e, 0xba, 0x20, 0x54, 0x61, 0x72, 0x6a, 0x65, 0x74, 0x61,
        ]),
      ),
    );

    expect((await http.get('https://x.test', { charset: 'latin1' })).data).toBe(
      'Nº Tarjeta',
    );
  });

  it('[SUCCESS] exposes the headers of the answer', async () => {
    fetchMock.mockResolvedValue(
      new Response('{}', { headers: { 'last-modified': 'yesterday' } }),
    );

    const { headers } = await http.get('https://x.test');

    expect(headers.get('last-modified')).toBe('yesterday');
  });

  it('[SUCCESS] adds the parameters to the address, leaving out the missing ones', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await http.get('https://x.test/path', {
      params: { q: 'a b', page: 2, skip: undefined, flag: false },
    });

    const url = new URL(callOf().url);
    expect(url.searchParams.get('q')).toBe('a b');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('flag')).toBe('false');
    expect(url.searchParams.has('skip')).toBe(false);
  });

  it('[SUCCESS] identifies the bot and lets the caller add headers', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await http.get('https://x.test', { headers: { 'x-key': '1' } });

    const headers = callOf().init.headers as Headers;
    expect(headers.get('user-agent')).toBe('quiltro-bot');
    expect(headers.get('x-key')).toBe('1');
  });
});

describe('http.post', () => {
  it('[ERROR] refuses an answer bigger than 16 MB', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array(16 * 1024 * 1024 + 1)),
    );

    await expect(http.post('https://x.test', {})).rejects.toThrow(/too big/);
  });

  it('[SUCCESS] sends the body as JSON', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await http.post('https://x.test', { os: '123' });

    const { init } = callOf();
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"os":"123"}');
    expect((init.headers as Headers).get('content-type')).toBe(
      'application/json',
    );
  });

  it('[SUCCESS] respects a content type the caller chose', async () => {
    fetchMock.mockResolvedValue(Response.json({}));

    await http.post(
      'https://x.test',
      { a: 1 },
      { headers: { 'content-type': 'text/plain' } },
    );

    expect((callOf().init.headers as Headers).get('content-type')).toBe(
      'text/plain',
    );
  });
});

describe('http.postForm', () => {
  it('[SUCCESS] sends the fields as a form, not as JSON', async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true }));

    const { data } = await http.postForm('https://x.test', {
      a: '1',
      b: 'x y',
    });

    const { init } = callOf();
    expect(data).toEqual({ ok: true });
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(URLSearchParams);
    expect((init.body as URLSearchParams).toString()).toBe('a=1&b=x+y');
    expect((init.headers as Headers).has('content-type')).toBe(false);
  });
});

describe('http.probe', () => {
  it('[ERROR] reports the status, even when it is an error', async () => {
    fetchMock.mockResolvedValue(new Response('down', { status: 502 }));

    const result = await http.probe('https://x.test');

    expect(result.status).toBe(502);
    expect(result.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it('[ERROR] never throws: a site that does not answer is the result', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const result = await http.probe('https://x.test');

    expect(result.status).toBeUndefined();
  });
});

describe('http.getBuffer', () => {
  it('[ERROR] fails when the answer is not 2xx', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 404 }));

    await expect(http.getBuffer('https://x.test/a.png')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('[ERROR] refuses a file bigger than 16 MB', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array(16 * 1024 * 1024 + 1)),
    );

    await expect(http.getBuffer('https://x.test/big.png')).rejects.toThrow(
      /too big/,
    );
  });

  it('[ERROR] refuses a file that says it is bigger than 16 MB without reading it', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull: () => {
        throw new Error('the body should not be read');
      },
    });
    fetchMock.mockResolvedValue(
      new Response(body, {
        headers: { 'content-length': String(16 * 1024 * 1024 + 1) },
      }),
    );

    await expect(http.getBuffer('https://x.test/big.png')).rejects.toThrow(
      /too big/,
    );
  });

  it('[ERROR] refuses an address that is not https without opening it', async () => {
    await expect(http.getBuffer('http://x.test/a.png')).rejects.toThrow(
      /not allowed/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a host that is not one of the allowed ones', async () => {
    await expect(
      http.getBuffer('https://other.test/a.png', { hosts: ['x.test'] }),
    ).rejects.toThrow(/not allowed/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('[ERROR] refuses a redirect to an address that is not allowed', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://169.254.169.254/latest' },
      }),
    );

    await expect(http.getBuffer('https://x.test/a.png')).rejects.toThrow(
      /not allowed/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('[ERROR] gives up after three redirects', async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        new Response(null, {
          status: 301,
          headers: { location: '/again.png' },
        }),
      ),
    );

    await expect(http.getBuffer('https://x.test/a.png')).rejects.toThrow(
      /Too many redirects/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('[ERROR] refuses a file bigger than the limit the caller gives', async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array(11)));

    await expect(
      http.getBuffer('https://x.test/a.png', { maxBytes: 10 }),
    ).rejects.toThrow(/too big/);
  });

  it('[SUCCESS] follows a redirect to an allowed address, without letting fetch follow it', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'https://cdn.x.test/b.png' },
        }),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array([7])));

    const file = await http.getBuffer('https://x.test/a.png', {
      hosts: ['x.test'],
    });

    expect([...file]).toEqual([7]);
    expect(callOf(0).init.redirect).toBe('manual');
    expect(callOf(1).url).toBe('https://cdn.x.test/b.png');
  });

  it('[SUCCESS] gives an empty file when the answer has no body', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    expect(await http.getBuffer('https://x.test/empty.png')).toHaveLength(0);
  });

  it('[SUCCESS] downloads the file', async () => {
    fetchMock.mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));

    expect([...(await http.getBuffer('https://x.test/a.png'))]).toEqual([
      1, 2, 3,
    ]);
  });
});

describe('describeHttpError', () => {
  it('[SUCCESS] writes the status without the address', () => {
    expect(describeHttpError(new HttpError(503))).toBe('HTTP 503');
  });

  it('[SUCCESS] recognizes a timeout', () => {
    expect(
      describeHttpError(new DOMException('timed out', 'TimeoutError')),
    ).toBe('HTTP sin respuesta ETIMEDOUT');
  });

  it('[SUCCESS] reads the code of a network failure', () => {
    const error = new TypeError('fetch failed', {
      cause: { code: 'ECONNRESET' },
    });

    expect(describeHttpError(error)).toBe('HTTP sin respuesta ECONNRESET');
    expect(describeHttpError(new TypeError('fetch failed'))).toBe(
      'HTTP sin respuesta',
    );
  });

  it('[SUCCESS] falls back to the message, or to the text of whatever was thrown', () => {
    expect(describeHttpError(new Error('boom'))).toBe('boom');
    expect(describeHttpError('plain text')).toBe('plain text');
  });
});
