import { DataSource, QueryFailedError, type FindOptionsWhere } from 'typeorm';
import type { Invoice } from '../../../domain/entities/invoice';
import { PaymentMethod } from '../../../domain/enums/payment-method';
import {
  InvoiceConflictError,
  type DailyRevenueTotals,
  type IInvoiceRepository,
  type InvoiceDateRange,
  type InvoiceListQuery,
  type InvoicePage,
} from '../../../domain/repositories/invoice.repository.interface';
import { InvoiceOrmEntity } from '../entities/invoice.orm-entity';
import { InvoiceMapper } from '../mappers/invoice.mapper';

export class PostgresInvoiceRepository implements IInvoiceRepository {
  constructor(private readonly dataSource: DataSource) {}

  findById(id: string): Promise<Invoice | null> {
    return this.findOne({ id });
  }

  findByCheckoutId(checkoutId: string): Promise<Invoice | null> {
    return this.findOne({ checkoutId });
  }

  findByOrderId(orderId: string): Promise<Invoice | null> {
    return this.findOne({ orderId });
  }

  async insert(invoice: Invoice): Promise<void> {
    const row = InvoiceMapper.toOrm(invoice);
    const runner = this.dataSource.createQueryRunner();
    try {
      await runner.connect();
      await runner.startTransaction();
      // INSERT only: an existing immutable invoice must never be overwritten.
      await runner.manager.insert(InvoiceOrmEntity, row);
      await runner.commitTransaction();
    } catch (error) {
      let rolledBack = false;
      if (runner.isTransactionActive) {
        try {
          await runner.rollbackTransaction();
          rolledBack = true;
        } catch {
          // Outcome remains unknown. Never convert this to a safe conflict.
        }
      }
      if (rolledBack && this.isInvoiceConflict(error))
        throw new InvoiceConflictError();
      throw error;
    } finally {
      // A pool cleanup failure must not turn a confirmed commit into a failure.
      await runner.release().catch(() => undefined);
    }
  }

  async list(input: InvoiceListQuery): Promise<InvoicePage> {
    // Both statements observe one committed snapshot, including empty pages.
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const query = manager
        .getRepository(InvoiceOrmEntity)
        .createQueryBuilder('invoice');
      if (input.dateRange) {
        query.where('invoice.paidAt >= :from AND invoice.paidAt < :to', {
          from: input.dateRange.fromInclusive,
          to: input.dateRange.toExclusive,
        });
      }
      const count = await query
        .clone()
        .select('COUNT(*)::text', 'total')
        .getRawOne<{ total: string }>();
      const rows = await query
        .orderBy('invoice.paidAt', 'DESC')
        .addOrderBy('invoice.id', 'DESC')
        .offset((input.page - 1) * input.limit)
        .limit(input.limit)
        .getMany();
      return {
        invoices: rows.map(InvoiceMapper.toDomain),
        total: BigInt(count!.total),
      };
    });
  }

  async aggregateRevenue(range: InvoiceDateRange): Promise<DailyRevenueTotals> {
    const row = await this.dataSource
      .getRepository(InvoiceOrmEntity)
      .createQueryBuilder('invoice')
      .select('COALESCE(SUM(invoice.totalAmount), 0)::text', 'totalRevenue')
      .addSelect('COUNT(*)::text', 'invoiceCount')
      .addSelect(
        'COALESCE(SUM(invoice.totalAmount) FILTER (WHERE invoice.paymentMethod = :cash), 0)::text',
        'cashRevenue',
      )
      .addSelect(
        'COALESCE(SUM(invoice.totalAmount) FILTER (WHERE invoice.paymentMethod = :bank), 0)::text',
        'bankTransferRevenue',
      )
      .where('invoice.paidAt >= :from AND invoice.paidAt < :to', {
        from: range.fromInclusive,
        to: range.toExclusive,
        cash: PaymentMethod.CASH,
        bank: PaymentMethod.BANK_TRANSFER,
      })
      .getRawOne<{
        totalRevenue: string;
        invoiceCount: string;
        cashRevenue: string;
        bankTransferRevenue: string;
      }>();
    return {
      totalRevenue: BigInt(row!.totalRevenue),
      invoiceCount: BigInt(row!.invoiceCount),
      cashRevenue: BigInt(row!.cashRevenue),
      bankTransferRevenue: BigInt(row!.bankTransferRevenue),
    };
  }

  private async findOne(
    where: FindOptionsWhere<InvoiceOrmEntity>,
  ): Promise<Invoice | null> {
    const row = await this.dataSource
      .getRepository(InvoiceOrmEntity)
      .findOneBy(where);
    return row ? InvoiceMapper.toDomain(row) : null;
  }

  private isInvoiceConflict(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;
    const driver = error.driverError as { code?: string; constraint?: string };
    return (
      driver.code === '23505' &&
      ['uq_invoices_order_id', 'uq_invoices_checkout_id'].includes(
        driver.constraint ?? '',
      )
    );
  }
}
