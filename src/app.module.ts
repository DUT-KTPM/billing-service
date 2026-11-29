import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createDatabaseOptions } from './infrastructure/config/database.config';
import { validateEnvironment } from './infrastructure/config/environment';
import { SERVICE_NAME } from './infrastructure/config/service.config';
import { HealthController } from './presentation/controllers/health.controller';
import { BillingController } from './presentation/controllers/billing.controller';
import type { OrderGateway } from './application/ports/order.gateway';
import { PreviewOrderUseCase } from './application/use-cases/preview-order.use-case';
import { HttpOrderGateway } from './infrastructure/gateways/http-order.gateway';
const ORDER_GATEWAY = Symbol('ORDER_GATEWAY');

@Module({})
export class AppModule {
  static async register(): Promise<DynamicModule> {
    const config = await ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.NODE_ENV === 'test',
      validate: validateEnvironment,
    });
    const environment = validateEnvironment(process.env);
    return {
      module: AppModule,
      imports: [
        config,
        ...(environment.DATABASE_ENABLED
          ? [
              TypeOrmModule.forRootAsync({
                inject: [ConfigService],
                useFactory: (settings: ConfigService) => ({
                  ...createDatabaseOptions(
                    settings.get<string>('DATABASE_URL'),
                  ),
                  retryAttempts: 1,
                  verboseRetryLog: false,
                }),
              }),
            ]
          : []),
      ],
      controllers: [HealthController, BillingController],
      providers: [
        { provide: 'SERVICE_NAME', useValue: SERVICE_NAME },
        {
          provide: ORDER_GATEWAY,
          inject: [ConfigService],
          useFactory: (settings: ConfigService) =>
            new HttpOrderGateway(
              settings.get<string>('ORDER_SERVICE_URL') ?? '',
              settings.get<string>('ORDER_SERVICE_TOKEN') ?? '',
            ),
        },
        {
          provide: PreviewOrderUseCase,
          inject: [ORDER_GATEWAY],
          useFactory: (gateway: OrderGateway) => new PreviewOrderUseCase(gateway),
        },
      ],
    };
  }
}
