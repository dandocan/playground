import { answerGame } from '../../../test/fixtures.js';
import { IMAGE_STAGES, IMAGE_URL_PREFIX, ImageSigner, resolveImageSecret } from './image-token.js';

const puzzleId = '22222222-2222-4222-8222-222222222222';

describe('ImageSigner', () => {
  const signer = new ImageSigner();

  beforeEach(() => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('issues a token of the form <puzzle id>.<stage>.<signature>', () => {
    const [id, stage, signature] = signer.sign(puzzleId, 'cover').split('.');

    expect(id).toBe(puzzleId);
    expect(stage).toBe('cover');
    expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('gives the same token every time, so one cached copy serves every player', () => {
    expect(signer.sign(puzzleId, 'cover')).toBe(signer.sign(puzzleId, 'cover'));
  });

  it('gives each stage and each puzzle its own token', () => {
    const tokens = new Set([
      ...IMAGE_STAGES.map((stage) => signer.sign(puzzleId, stage)),
      signer.sign(answerGame.id, 'cover'),
    ]);

    expect(tokens.size).toBe(IMAGE_STAGES.length + 1);
  });

  it('builds a ready-to-use path', () => {
    expect(signer.url(puzzleId, 'screenshot-full')).toBe(
      `${IMAGE_URL_PREFIX}/${signer.sign(puzzleId, 'screenshot-full')}`,
    );
  });

  it.each(IMAGE_STAGES)('verifies its own %s token', (stage) => {
    expect(signer.verify(signer.sign(puzzleId, stage))).toEqual({ puzzleId, stage });
  });

  describe('rejects', () => {
    const token = new ImageSigner().sign(puzzleId, 'cover');
    const [id, stage, signature] = token.split('.');
    const flip = (value: string) =>
      value.slice(0, -1) + (value.endsWith('A') ? 'B' : 'A');

    it.each([
      ['an empty string', ''],
      ['a plain word', 'cover'],
      ['too few parts', `${id}.${stage}`],
      ['too many parts', `${token}.extra`],
      ['a changed signature', `${id}.${stage}.${flip(signature)}`],
      ['a truncated signature', `${id}.${stage}.${signature.slice(0, 20)}`],
      ['an empty signature', `${id}.${stage}.`],
      ['a longer signature', `${id}.${stage}.${signature}AAAA`],
      ['another stage with the same signature', `${id}.screenshot-full.${signature}`],
      ['another puzzle with the same signature', `${answerGame.id}.${stage}.${signature}`],
      ['an unknown stage', `${id}.answer.${signature}`],
      ['a puzzle id that is not a uuid', `puzzle.${stage}.${signature}`],
    ])('%s', (_name, bad) => {
      expect(signer.verify(bad)).toBeNull();
    });

    it('a token signed with a different secret', () => {
      vi.stubEnv('BETTER_AUTH_SECRET', 'another-secret');

      expect(signer.verify(token)).toBeNull();
    });
  });
});

describe('resolveImageSecret', () => {
  it('uses the configured secret', () => {
    expect(resolveImageSecret({ BETTER_AUTH_SECRET: 'abc' })).toBe('abc');
  });

  it('falls back to a fixed key for local development', () => {
    expect(resolveImageSecret({})).toBe(resolveImageSecret({ NODE_ENV: 'test' }));
    expect(resolveImageSecret({})).not.toBe('');
  });

  it.each([
    ['a Vercel deployment', { VERCEL_ENV: 'preview' }],
    ['production', { NODE_ENV: 'production' }],
  ])('refuses to sign without a secret on %s', (_name, env) => {
    expect(() => resolveImageSecret(env)).toThrow('BETTER_AUTH_SECRET');
  });
});
