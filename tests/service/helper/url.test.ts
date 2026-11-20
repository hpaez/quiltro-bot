import { describe, expect, it } from 'vitest';
import { isAllowedUrl } from '../../../service/helper/url';

describe('isAllowedUrl', () => {
  it('[ERROR] refuses a text that is not an address', () => {
    expect(isAllowedUrl({ url: 'not an address' })).toBe(false);
    expect(isAllowedUrl({ url: '/app/data/quiltro.db' })).toBe(false);
  });

  it('[ERROR] refuses anything that is not https', () => {
    expect(isAllowedUrl({ url: 'http://cdn.example.com/a.png' })).toBe(false);
    expect(isAllowedUrl({ url: 'file:///etc/passwd' })).toBe(false);
  });

  it('[ERROR] refuses IP addresses, localhost and hosts without a domain', () => {
    expect(
      isAllowedUrl({ url: 'https://169.254.169.254/latest/meta-data' }),
    ).toBe(false);
    expect(isAllowedUrl({ url: 'https://127.0.0.1/a.png' })).toBe(false);
    expect(isAllowedUrl({ url: 'https://[::1]/a.png' })).toBe(false);
    expect(isAllowedUrl({ url: 'https://localhost/a.png' })).toBe(false);
    expect(isAllowedUrl({ url: 'https://api.localhost/a.png' })).toBe(false);
    expect(isAllowedUrl({ url: 'https://lavalink/a.png' })).toBe(false);
  });

  it('[ERROR] refuses a host that only looks like an allowed one', () => {
    const hosts = ['pearlcdn.com'];

    expect(
      isAllowedUrl({ url: 'https://attacker.test/pearlcdn.com.png', hosts }),
    ).toBe(false);
    expect(
      isAllowedUrl({ url: 'https://pearlcdn.com.attacker.test/a.svg', hosts }),
    ).toBe(false);
    expect(isAllowedUrl({ url: 'https://evilpearlcdn.com/a.svg', hosts })).toBe(
      false,
    );
  });

  it('[SUCCESS] accepts any public https host when no hosts are given', () => {
    expect(isAllowedUrl({ url: 'https://cdn.example.com/a.png?v=1' })).toBe(
      true,
    );
  });

  it('[SUCCESS] accepts an allowed host and its subdomains, in any case and with a final dot', () => {
    const hosts = ['pearlcdn.com'];

    expect(isAllowedUrl({ url: 'https://pearlcdn.com/a.svg', hosts })).toBe(
      true,
    );
    expect(isAllowedUrl({ url: 'https://S1.PearlCDN.com/a.svg', hosts })).toBe(
      true,
    );
    expect(isAllowedUrl({ url: 'https://s1.pearlcdn.com./a.svg', hosts })).toBe(
      true,
    );
  });
});
