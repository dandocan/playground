import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { AuthService } from './../src/auth/auth.service.js';

const user = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@example.com',
  image: null,
  emailVerified: true,
};

// Stands in for the database-backed session lookup.
const fakeAuth = {
  getUser: async (headers: Headers) =>
    headers.get('cookie') === 'better-auth.session_token=valid' ? user : null,
};

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AuthService)
      .useValue(fakeAuth)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET) is public', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/me (GET) returns 401 without a session', () => {
    return request(app.getHttpServer()).get('/me').expect(401);
  });

  it('/me (GET) returns 401 with an invalid session cookie', () => {
    return request(app.getHttpServer())
      .get('/me')
      .set('Cookie', 'better-auth.session_token=forged')
      .expect(401);
  });

  it('/me (GET) returns the signed-in user', () => {
    return request(app.getHttpServer())
      .get('/me')
      .set('Cookie', 'better-auth.session_token=valid')
      .expect(200)
      .expect(user);
  });

  afterEach(async () => {
    await app.close();
  });
});
