import type { IInvoiceRepository } from '../../domain/repositories/invoice.repository.interface';
import { toInvoiceOutput, type InvoiceOutput } from '../dto/invoice.output';
import { BillingError } from '../errors/billing.error';

export class GetInvoiceUseCase {
  constructor(private readonly invoices: IInvoiceRepository) {}

  async execute(invoiceId: string): Promise<InvoiceOutput> {
    const invoice = await this.invoices.findById(invoiceId).catch(() => {
      throw new BillingError('DEPENDENCY_UNAVAILABLE');
    });
    if (!invoice) throw new BillingError('INVOICE_NOT_FOUND');
    return toInvoiceOutput(invoice);
  }
}
