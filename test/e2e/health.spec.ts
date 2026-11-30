import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { createApplication } from '../../src/create-application';

describe('standalone health scaffold', () => {
  let app: INestApplication;
  const original = { ...process.env };
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_ENABLED = 'false';
    delete process.env.DATABASE_URL;
    delete process.env.DIRECT_DATABASE_URL;
    app = await createApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    process.env = original;
  });
  it('answers health without a registered database connection', async () => {
    expect(() => app.get(DataSource)).toThrow();
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);
    expect(response.body).toEqual({
      data: { status: 'ok', service: 'billing-service' },
    });
  });
  it('publishes health and the protected billing endpoints', async () => {
    const response = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(Object.keys(response.body.paths).sort()).toEqual([
      '/api/billing/orders/{id}/checkout',
      '/api/billing/orders/{id}/preview',
      '/health',
    ]);
    expect(response.body.paths['/health'].get.responses['200']).toBeDefined();
  });
  it('rejects anonymous preview requests before parameter validation', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/billing/orders/not-a-uuid/preview')
      .expect(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
  it('returns a normalized 404 for unimplemented business routes', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/not-implemented')
      .expect(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.details).toBeNull();
  });
});
