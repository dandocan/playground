import { BadRequestException } from '@nestjs/common';
import { ANON_COOKIE, isSecureDeployment, readAnonId, readCookie } from './cookies.js';
import { parseGuessBody } from './guess-body.js';

const id = '44444444-4444-4444-8444-444444444444';

describe('cookies', () => {
  it('reads a named cookie from a header', () => {
    expect(readCookie('a=1; b=two; c=3', 'b')).toBe('two');
    expect(readCookie('a=1', 'missing')).toBeUndefined();
    expect(readCookie(undefined, 'a')).toBeUndefined();
  });

  it('does not match a cookie that only ends with the name', () => {
    expect(readCookie('not_cm_anon=1', ANON_COOKIE)).toBeUndefined();
  });

  it('only accepts a well-formed anonymous id', () => {
    expect(readAnonId(`${ANON_COOKIE}=${id}`)).toBe(id);
    expect(readAnonId(`${ANON_COOKIE}=not-a-uuid`)).toBeUndefined();
    expect(readAnonId(`${ANON_COOKIE}=${id}'; drop table`)).toBeUndefined();
  });

  it('marks the cookie secure on Vercel or an https base URL only', () => {
    expect(isSecureDeployment({ VERCEL: '1' })).toBe(true);
    expect(isSecureDeployment({ BETTER_AUTH_URL: 'https://example.test' })).toBe(true);
    expect(isSecureDeployment({ BETTER_AUTH_URL: 'http://localhost:3000' })).toBe(false);
    expect(isSecureDeployment({})).toBe(false);
  });
});

describe('parseGuessBody', () => {
  it('accepts a game guess', () => {
    expect(parseGuessBody({ position: 3, gameId: id })).toEqual({ position: 3, gameId: id });
  });

  it('accepts a skip', () => {
    expect(parseGuessBody({ position: 1, skip: true })).toEqual({ position: 1, gameId: null });
  });

  it.each([
    ['no body', undefined],
    ['a string', 'guess'],
    ['no position', { gameId: id }],
    ['a fractional position', { position: 1.5, gameId: id }],
    ['a position of 0', { position: 0, gameId: id }],
    ['a position past the last guess', { position: 12, gameId: id }],
    ['a string position', { position: '2', gameId: id }],
    ['neither game nor skip', { position: 2 }],
    ['a game name instead of an id', { position: 2, gameId: 'Portal' }],
    ['skip and a game together', { position: 2, gameId: id, skip: true }],
    ['skip set to false without a game', { position: 2, skip: false }],
  ])('rejects %s', (_name, body) => {
    expect(() => parseGuessBody(body)).toThrow(BadRequestException);
  });
});
