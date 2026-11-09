import { describe, expect, it } from 'vitest';
import { cookieOptions } from '../../../api/helper/cookies';

describe('cookieOptions', () => {
  it('[SUCCESS] hides the cookie from scripts and ties it to the site', () => {
    expect(
      cookieOptions({ publicUrl: 'https://api.test' }, '/auth', 600),
    ).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/auth',
      maxAge: 600,
    });
  });

  it('[SUCCESS] is not Secure when the API is served over plain HTTP (local development)', () => {
    expect(
      cookieOptions({ publicUrl: 'http://localhost:3000' }, '/', 60).secure,
    ).toBe(false);
  });
});
