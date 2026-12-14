import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  it('/api/v1/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200)
      .expect({ status: 'ok', service: 'api' });
  });

  it('/api/v1/sources/ytmusic:demo (GET) rejects unauthenticated requests', () => {
    return request(app.getHttpServer())
      .get('/api/v1/sources/ytmusic:demo')
      .expect(401);
  });

  it('/api/v1/playlists (GET) rejects unauthenticated requests', () => {
    return request(app.getHttpServer())
      .get('/api/v1/playlists')
      .expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
