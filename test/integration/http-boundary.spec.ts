import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, MinLength } from 'class-validator';
import request from 'supertest';
import { configureApplication } from '../../src/create-application';

// Test-only route/DTO exercises global HTTP configuration; no business API is added.
class ProbeDto {
  @IsString() @MinLength(1) value!: string;
}
@Controller('__test')
class ProbeController {
  @Post() echo(@Body() input: ProbeDto): { data: ProbeDto } {
    return { data: input };
  }
  @Get('failure') fail(): never {
    throw new Error('sensitive-internal-value');
  }
}

describe('HTTP boundary integration', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ProbeController],
    }).compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  it('uses ValidationPipe and the contract error envelope for missing fields', async () => {
    const response = await request(app.getHttpServer())
      .post('/__test')
      .send({})
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details.messages.length).toBeGreaterThan(0);
  });
  it('rejects unknown fields rather than silently removing them', async () => {
    await request(app.getHttpServer())
      .post('/__test')
      .send({ value: 'ok', extra: 'forbidden' })
      .expect(400);
  });
  it('accepts the declared DTO', async () => {
    const response = await request(app.getHttpServer())
      .post('/__test')
      .send({ value: 'ok' })
      .expect(201);
    expect(response.body).toEqual({ data: { value: 'ok' } });
  });
  it('redacts unexpected exception details', async () => {
    const response = await request(app.getHttpServer())
      .get('/__test/failure')
      .expect(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
        details: null,
      },
    });
    expect(JSON.stringify(response.body)).not.toContain(
      'sensitive-internal-value',
    );
  });
});
