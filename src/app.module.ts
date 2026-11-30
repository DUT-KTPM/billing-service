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
import { randomUUID } from 'node:crypto';
import { AuthenticateUser } from './application/authorization/authenticate-user';
import { CheckoutOrderUseCase } from './application/use-cases/checkout-order.use-case';
import { AuthorizeUser } from './application/authorization/authorize-user';
import { Rs256TokenVerifier } from './infrastructure/auth/rs256-token-verifier';
import {
  UnavailableInvoiceRepository,
  UnavailableCheckoutOrderGateway,
  UnavailableTableGateway,
  UnavailableUserGateway,
} from './infrastructure/dependencies/unavailable-billing.adapters';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard';
import { RolesGuard } from './presentation/guards/roles.guard';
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
        JwtAuthGuard,
        RolesGuard,
        {
          provide: AuthenticateUser,
          inject: [ConfigService],
          useFactory: (settings: ConfigService) =>
            new AuthenticateUser(
              new Rs256TokenVerifier(
                settings.get<string>('JWT_PUBLIC_KEY') ?? '',
              ),
            ),
        },
        {
          provide: AuthorizeUser,
          useFactory: () => new AuthorizeUser(new UnavailableUserGateway()),
        },
        {
          provide: CheckoutOrderUseCase,
          useFactory: () =>
            new CheckoutOrderUseCase(
              new UnavailableInvoiceRepository(),
              new UnavailableCheckoutOrderGateway(),
              new UnavailableTableGateway(),
              {
                newInvoiceId: () => randomUUID(),
                now: () => new Date().toISOString(),
              },
            ),
        },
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
          useFactory: (gateway: OrderGateway) =>
            new PreviewOrderUseCase(gateway),
        },
      ],
    };
  }
}
