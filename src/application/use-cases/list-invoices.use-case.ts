import type { IInvoiceRepository } from '../../domain/repositories/invoice.repository.interface';
import { toInvoiceOutput } from '../dto/invoice.output';
import {
  parseBillingDay,
  type ListInvoicesInput,
  type ListInvoicesOutput,
} from '../dto/invoice-queries';
import { BillingError } from '../errors/billing.error';

export class ListInvoicesUseCase {
  constructor(private readonly invoices: IInvoiceRepository) {}

  async execute(input: ListInvoicesInput): Promise<ListInvoicesOutput> {
    const page = input.page ?? 1;
    const limit = input.limit ?? 20;
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 2147483647 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    )
      throw new BillingError('VALIDATION_ERROR');
    const dateRange =
      input.date === undefined
        ? undefined
        : parseBillingDay(input.date).toRange();
    const result = await this.invoices
      .list({ page, limit, dateRange })
      .catch(() => {
        throw new BillingError('DEPENDENCY_UNAVAILABLE');
      });
    if (
      typeof result.total !== 'bigint' ||
      result.total < 0n ||
      result.total > BigInt(Number.MAX_SAFE_INTEGER)
    )
      throw new Error('Invoice count exceeds supported range');
    return {
      data: result.invoices.map(toInvoiceOutput),
      meta: { page, limit, total: Number(result.total) },
    };
  }
}
