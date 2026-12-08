import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { AuthService } from './../src/auth/auth.service.js';
import { MAX_GUESSES } from './../src/games/clues.js';
import { GamesRepository } from './../src/games/games.repository.js';
import { answerGame, otherGameId } from './fixtures.js';
import { FakeGamesRepository, knownGames } from './fake-games-repository.js';

const user = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@example.com',
  image: null,
  emailVerified: true,
};
const anonId = '77777777-7777-4777-8777-777777777777';
const anonCookie = `cm_anon=${anonId}`;
const sessionCookie = 'better-auth.session_token=valid';
const thirdGameId = knownGames[2].id;

const fakeAuth = {
  getUser: async (headers: Headers) =>
    headers.get('cookie')?.includes(sessionCookie) ? user : null,
};

describe('Clue Master (e2e)', () => {
  let app: INestApplication<App>;
  let games: FakeGamesRepository;

  beforeEach(async () => {
    games = new FakeGamesRepository();
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthService)
      .useValue(fakeAuth)
      .overrideProvider(GamesRepository)
      .useValue(games)
      .compile();
    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const today = (cookie?: string) =>
    request(app.getHttpServer())
      .get('/games/clue-master/today')
      .set('Cookie', cookie ?? '');
  const guess = (body: object, cookie?: string) =>
    request(app.getHttpServer())
      .post('/games/clue-master/today/guess')
      .set('Cookie', cookie ?? '')
      .send(body);

  describe('GET /games/clue-master/today', () => {
    it('is open to anyone, shows one clue and is never cached', async () => {
      const response = await today().expect(200);

      expect(response.body).toMatchObject({
        status: 'playing',
        guesses: [],
        answer: null,
        signedIn: false,
        totalClues: 11,
        maxGuesses: 11,
      });
      expect(response.body.clues).toHaveLength(1);
      expect(response.headers['cache-control']).toBe('private, no-store');
    });

    it('does not set a cookie just for looking', async () => {
      const response = await today().expect(200);

      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('recognises a signed-in user', async () => {
      const response = await today(sessionCookie).expect(200);

      expect(response.body.signedIn).toBe(true);
    });
  });

  describe('POST /games/clue-master/today/guess', () => {
    it('gives a first-time anonymous player an httpOnly cookie and unlocks a clue', async () => {
      const response = await guess({ position: 1, gameId: otherGameId }).expect(200);

      const [cookie] = response.headers['set-cookie'] as unknown as string[];
      expect(cookie).toMatch(/^cm_anon=[0-9a-f-]{36};/);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Lax');
      expect(cookie).toContain('Path=/');
      expect(response.body.clues).toHaveLength(2);
      expect(response.body.guesses).toEqual([
        { position: 1, gameId: otherGameId, name: 'Some Other Game', year: 2001, correct: false },
      ]);
    });

    it('remembers the anonymous player through the cookie, without issuing another', async () => {
      const first = await guess({ position: 1, gameId: otherGameId });
      const cookie = (first.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

      const second = await guess({ position: 2, gameId: thirdGameId }, cookie).expect(200);
      const view = await today(cookie).expect(200);

      expect(second.headers['set-cookie']).toBeUndefined();
      expect(view.body.guesses).toHaveLength(2);
      expect(view.body.clues).toHaveLength(3);
    });

    it('treats a skip as a wrong guess', async () => {
      const response = await guess({ position: 1, skip: true }).expect(200);

      expect(response.body.clues).toHaveLength(2);
      expect(response.body.guesses[0]).toMatchObject({ gameId: null, correct: false });
    });

    it('wins on the right game and then reveals the answer, every clue and the results', async () => {
      const response = await guess({ position: 1, gameId: answerGame.id }).expect(200);

      expect(response.body).toMatchObject({
        status: 'won',
        answer: { id: answerGame.id, name: 'The Witcher 3: Wild Hunt', year: 2015 },
        results: { players: 1, wins: 1, losses: 0 },
      });
      expect(response.body.clues).toHaveLength(11);
    });

    it('loses after the last wrong guess', async () => {
      const cookie = anonCookie;
      let last;
      for (let position = 1; position <= MAX_GUESSES; position++) {
        last = await guess({ position, skip: true }, cookie).expect(200);
      }

      expect(last?.body).toMatchObject({ status: 'lost', answer: { name: answerGame.name } });
    });

    it('does not count a repeated request twice (double click)', async () => {
      await guess({ position: 1, skip: true }, anonCookie).expect(200);
      await guess({ position: 1, skip: true }, anonCookie).expect(409);

      const view = await today(anonCookie).expect(200);
      expect(view.body.guesses).toHaveLength(1);
    });

    it('refuses guessing the same game twice and guessing after the end', async () => {
      await guess({ position: 1, gameId: otherGameId }, anonCookie).expect(200);
      await guess({ position: 2, gameId: otherGameId }, anonCookie).expect(409);
      await guess({ position: 2, gameId: answerGame.id }, anonCookie).expect(200);
      await guess({ position: 3, skip: true }, anonCookie).expect(409);
    });

    it.each([
      ['free text instead of a game id', { position: 1, gameId: 'Portal' }],
      ['a missing position', { gameId: otherGameId }],
      ['neither a game nor a skip', { position: 1 }],
    ])('answers %s with 400', async (_name, body) => {
      await guess(body).expect(400);
    });

    it('answers an unknown game id with 400', async () => {
      await guess({ position: 1, gameId: '99999999-9999-4999-8999-999999999999' }).expect(400);
    });

    it('never stores a user and an anonymous id together: a signed-in guess needs no cookie', async () => {
      const response = await guess({ position: 1, skip: true }, sessionCookie).expect(200);

      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.body.signedIn).toBe(true);
    });
  });

  describe('signing in after playing anonymously', () => {
    it('moves the anonymous attempt to the account and clears the cookie', async () => {
      await guess({ position: 1, skip: true }, anonCookie).expect(200);
      await guess({ position: 2, skip: true }, anonCookie).expect(200);

      const response = await today(`${anonCookie}; ${sessionCookie}`).expect(200);

      expect(games.claims).toEqual([[user.id, anonId]]);
      expect(response.body.signedIn).toBe(true);
      expect(response.body.guesses).toHaveLength(2);
      const [cleared] = response.headers['set-cookie'] as unknown as string[];
      expect(cleared).toMatch(/^cm_anon=;/);
      expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    });
  });

  describe('never leaks the answer or a locked clue', () => {
    // Each secret is checked until the clue that legitimately contains it unlocks, which is
    // after `unlockedAt` wrong guesses. Some never appear while the puzzle is running.
    const secrets = [
      { text: answerGame.id, unlockedAt: Infinity },
      { text: 'Wild Hunt', unlockedAt: Infinity },
      { text: 'coaarl', unlockedAt: Infinity },
      { text: 'Witcher', unlockedAt: 6 }, // the series clue
      { text: '"stage":"cover"', unlockedAt: 8 },
      { text: '"stage":"screenshot-crop"', unlockedAt: 9 },
      { text: '"stage":"screenshot-full"', unlockedAt: 10 },
    ];

    it('for every number of wrong guesses', async () => {
      for (let wrong = 0; wrong < MAX_GUESSES; wrong++) {
        const { body } = await today(anonCookie).expect(200);
        const json = JSON.stringify(body);

        for (const secret of secrets) {
          if (wrong < secret.unlockedAt) {
            expect(json, `${secret.text} after ${wrong} wrong guesses`).not.toContain(secret.text);
          } else {
            expect(json, `${secret.text} after ${wrong} wrong guesses`).toContain(secret.text);
          }
        }
        expect(body.clues).toHaveLength(wrong + 1);
        expect(body.answer).toBeNull();

        if (wrong < MAX_GUESSES - 1) {
          await guess({ position: wrong + 1, skip: true }, anonCookie).expect(200);
        }
      }
    });
  });

  describe('GET /games/search', () => {
    it('is open to anyone and may be cached briefly', async () => {
      const response = await request(app.getHttpServer())
        .get('/games/search')
        .query({ q: 'other' })
        .expect(200);

      expect(response.body).toEqual([{ id: otherGameId, name: 'Some Other Game', year: 2001 }]);
      expect(response.headers['cache-control']).toContain('public');
    });

    it('returns nothing for a query that is too short or missing', async () => {
      await request(app.getHttpServer()).get('/games/search').query({ q: 'a' }).expect(200, []);
      await request(app.getHttpServer()).get('/games/search').expect(200, []);
    });
  });

  describe('GET /games/clue-master/stats', () => {
    it('has no personal stats for a player who has not started', async () => {
      const response = await request(app.getHttpServer())
        .get('/games/clue-master/stats')
        .expect(200);

      expect(response.body).toEqual({ personal: null, today: null });
    });

    it('shows personal stats, and the results of today only once finished', async () => {
      await guess({ position: 1, skip: true }, anonCookie).expect(200);
      const playing = await request(app.getHttpServer())
        .get('/games/clue-master/stats')
        .set('Cookie', anonCookie)
        .expect(200);
      expect(playing.body.personal).toMatchObject({ played: 0 });
      expect(playing.body.today).toBeNull();

      await guess({ position: 2, gameId: answerGame.id }, anonCookie).expect(200);
      const finished = await request(app.getHttpServer())
        .get('/games/clue-master/stats')
        .set('Cookie', anonCookie)
        .expect(200);
      expect(finished.body.today).toMatchObject({ players: 1, wins: 1 });
    });
  });
});
