import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { PostgresInvoiceRepository } from './infrastructure/persistence/repositories/postgres-invoice.repository';
import { createDatabaseOptions } from './infrastructure/config/database.config';
import { validateEnvironment } from './infrastructure/config/environment';
import { SERVICE_NAME } from './infrastructure/config/service.config';
import { HealthController } from './presentation/controllers/health.controller';
import { BillingController } from './presentation/controllers/billing.controller';
import type { OrderGateway } from './application/ports/order.gateway';
import { PreviewOrderUseCase } from './application/use-cases/preview-order.use-case';
import { HttpOrderGateway } from './infrastructure/gateways/http-order.gateway';
import { HttpCheckoutOrderGateway } from './infrastructure/gateways/http-checkout-order.gateway';
import { HttpTableGateway } from './infrastructure/gateways/http-table.gateway';
import { HttpUserGateway } from './infrastructure/gateways/http-user.gateway';
import { InternalHttpClient } from './infrastructure/gateways/internal-http.client';
import { randomUUID } from 'node:crypto';
import { AuthenticateUser } from './application/authorization/authenticate-user';
import { CheckoutOrderUseCase } from './application/use-cases/checkout-order.use-case';
import { GetInvoiceUseCase } from './application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from './application/use-cases/list-invoices.use-case';
import { GetDailyRevenueUseCase } from './application/use-cases/get-daily-revenue.use-case';
import type { IInvoiceRepository } from './domain/repositories/invoice.repository.interface';
import { InvoicesController } from './presentation/controllers/invoices.controller';
import { RevenueController } from './presentation/controllers/revenue.controller';
import { AuthorizeUser } from './application/authorization/authorize-user';
import { Rs256TokenVerifier } from './infrastructure/auth/rs256-token-verifier';
import { UnavailableInvoiceRepository } from './infrastructure/dependencies/unavailable-billing.adapters';
import { JwtAuthGuard } from './presentation/guards/jwt-auth.guard';
import { RolesGuard } from './presentation/guards/roles.guard';
const ORDER_GATEWAY = Symbol('ORDER_GATEWAY');
const INVOICE_REPOSITORY = Symbol('INVOICE_REPOSITORY');

function serviceClient(
  settings: ConfigService,
  service: 'USER' | 'ORDER' | 'TABLE',
) {
  return new InternalHttpClient(
    settings.get<string>(`${service}_SERVICE_URL`) ?? '',
    settings.get<string>(`${service}_SERVICE_TOKEN`) ?? '',
  );
}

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
      controllers: [
        HealthController,
        BillingController,
        InvoicesController,
        RevenueController,
      ],
      providers: [
        { provide: 'SERVICE_NAME', useValue: SERVICE_NAME },
        JwtAuthGuard,
        RolesGuard,
        environment.DATABASE_ENABLED
          ? {
              provide: INVOICE_REPOSITORY,
              inject: [DataSource],
              useFactory: (dataSource: DataSource) =>
                new PostgresInvoiceRepository(dataSource),
            }
          : {
              provide: INVOICE_REPOSITORY,
              useFactory: () => new UnavailableInvoiceRepository(),
            },
        {
          provide: ListInvoicesUseCase,
          inject: [INVOICE_REPOSITORY],
          useFactory: (repository: IInvoiceRepository) =>
            new ListInvoicesUseCase(repository),
        },
        {
          provide: GetInvoiceUseCase,
          inject: [INVOICE_REPOSITORY],
          useFactory: (repository: IInvoiceRepository) =>
            new GetInvoiceUseCase(repository),
        },
        {
          provide: GetDailyRevenueUseCase,
          inject: [INVOICE_REPOSITORY],
          useFactory: (repository: IInvoiceRepository) =>
            new GetDailyRevenueUseCase(repository),
        },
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
          inject: [ConfigService],
          useFactory: (settings: ConfigService) =>
            new AuthorizeUser(
              new HttpUserGateway(serviceClient(settings, 'USER')),
            ),
        },
        {
          provide: CheckoutOrderUseCase,
          inject: [INVOICE_REPOSITORY, ConfigService],
          useFactory: (
            repository: IInvoiceRepository,
            settings: ConfigService,
          ) =>
            new CheckoutOrderUseCase(
              repository,
              new HttpCheckoutOrderGateway(serviceClient(settings, 'ORDER')),
              new HttpTableGateway(serviceClient(settings, 'TABLE')),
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
            new HttpOrderGateway(serviceClient(settings, 'ORDER')),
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
