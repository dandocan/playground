import { answerGame, otherGameId } from '../../test/fixtures.js';
import { MAX_GUESSES } from './clues.js';
import { evaluateGuess } from './guess-rules.js';

const base = {
  status: 'playing' as const,
  guessCount: 0,
  guessedGameIds: [] as string[],
  answerGameId: answerGame.id,
  maxGuesses: MAX_GUESSES,
};

describe('evaluateGuess', () => {
  it('accepts a wrong guess and keeps playing', () => {
    expect(
      evaluateGuess({ ...base, input: { position: 1, gameId: otherGameId } }),
    ).toEqual({ ok: true, position: 1, correct: false, status: 'playing' });
  });

  it('wins on the right game, whichever guess it is', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: 4,
        input: { position: 5, gameId: answerGame.id },
      }),
    ).toEqual({ ok: true, position: 5, correct: true, status: 'won' });
  });

  it('counts a skip as a wrong guess', () => {
    expect(
      evaluateGuess({ ...base, input: { position: 1, gameId: null } }),
    ).toEqual({ ok: true, position: 1, correct: false, status: 'playing' });
  });

  it('allows repeated skips', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: 2,
        guessedGameIds: [],
        input: { position: 3, gameId: null },
      }),
    ).toMatchObject({ ok: true });
  });

  it('loses on a wrong last guess', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: MAX_GUESSES - 1,
        input: { position: MAX_GUESSES, gameId: otherGameId },
      }),
    ).toMatchObject({ ok: true, status: 'lost', correct: false });
  });

  it('still wins on the last guess', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: MAX_GUESSES - 1,
        input: { position: MAX_GUESSES, gameId: answerGame.id },
      }),
    ).toMatchObject({ ok: true, status: 'won' });
  });

  it.each(['won', 'lost'] as const)('rejects a guess after the puzzle is %s', (status) => {
    expect(
      evaluateGuess({
        ...base,
        status,
        guessCount: 3,
        input: { position: 4, gameId: otherGameId },
      }),
    ).toEqual({ ok: false, reason: 'finished' });
  });

  it('rejects a repeated or out-of-order request as stale', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: 2,
        input: { position: 2, gameId: otherGameId },
      }),
    ).toEqual({ ok: false, reason: 'stale' });
    expect(
      evaluateGuess({ ...base, input: { position: 3, gameId: otherGameId } }),
    ).toEqual({ ok: false, reason: 'stale' });
  });

  it('rejects guessing the same game twice', () => {
    expect(
      evaluateGuess({
        ...base,
        guessCount: 1,
        guessedGameIds: [otherGameId],
        input: { position: 2, gameId: otherGameId },
      }),
    ).toEqual({ ok: false, reason: 'duplicate' });
  });
});
