import { BillingDay } from '../../domain/value-objects/billing-day';
import { BillingError } from '../errors/billing.error';
import type { InvoiceOutput } from './invoice.output';

export interface ListInvoicesInput {
  readonly date?: string;
  readonly page?: number;
  readonly limit?: number;
}

export interface ListInvoicesOutput {
  data: InvoiceOutput[];
  meta: { page: number; limit: number; total: number };
}

export interface DailyRevenueOutput {
  date: string;
  timezone: 'Asia/Ho_Chi_Minh';
  totalRevenue: number;
  invoiceCount: number;
  cashRevenue: number;
  bankTransferRevenue: number;
}

export function parseBillingDay(date: string): BillingDay {
  try {
    return BillingDay.from(date);
  } catch {
    throw new BillingError('VALIDATION_ERROR');
  }
}
