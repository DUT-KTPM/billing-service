import type { IInvoiceRepository } from '../../domain/repositories/invoice.repository.interface';
import { BillingDay } from '../../domain/value-objects/billing-day';
import {
  parseBillingDay,
  type DailyRevenueOutput,
} from '../dto/invoice-queries';
import { BillingError } from '../errors/billing.error';

export class GetDailyRevenueUseCase {
  constructor(private readonly invoices: IInvoiceRepository) {}

  async execute(date: string): Promise<DailyRevenueOutput> {
    const day = parseBillingDay(date);
    const totals = await this.invoices
      .aggregateRevenue(day.toRange())
      .catch(() => {
        throw new BillingError('DEPENDENCY_UNAVAILABLE');
      });
    const toNumber = (value: bigint): number => {
      if (typeof value !== 'bigint' || value < 0n)
        throw new Error('Invalid revenue aggregate');
      if (value > BigInt(Number.MAX_SAFE_INTEGER))
        throw new BillingError('REVENUE_OVERFLOW');
      return Number(value);
    };
    return {
      date: day.date,
      timezone: BillingDay.TIMEZONE,
      totalRevenue: toNumber(totals.totalRevenue),
      invoiceCount: toNumber(totals.invoiceCount),
      cashRevenue: toNumber(totals.cashRevenue),
      bankTransferRevenue: toNumber(totals.bankTransferRevenue),
    };
  }
}
