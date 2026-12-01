import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { SERVICE_NAME } from './infrastructure/config/service.config';
import { GlobalExceptionFilter } from './presentation/filters/global-exception.filter';
export function configureApplication(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      validationError: { target: false, value: false },
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter());
  const settings = new DocumentBuilder()
    .setTitle(SERVICE_NAME)
    .setDescription(
      'Preview/checkout require active STAFF; invoice history/detail and daily revenue require active MANAGER. PostgreSQL persistence is available when DATABASE_ENABLED=true and migrations have been applied. User and checkout service integrations remain unavailable and fail closed with 503. Official contracts: docs/reference/docs/api-doc/.',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, settings));
}

export async function createApplication(): Promise<INestApplication> {
  const app = await NestFactory.create(await AppModule.register(), {
    logger: false,
    abortOnError: false,
  });
  configureApplication(app);
  app.enableShutdownHooks();
  return app;
}
