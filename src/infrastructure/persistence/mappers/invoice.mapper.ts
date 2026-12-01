import { Invoice } from '../../../domain/entities/invoice';
import { InvoiceOrmEntity } from '../entities/invoice.orm-entity';

export class InvoiceMapper {
  static toOrm(invoice: Invoice): InvoiceOrmEntity {
    return Object.assign(new InvoiceOrmEntity(), {
      id: invoice.id,
      checkoutId: invoice.checkoutId,
      orderId: invoice.orderId,
      tableId: invoice.tableId,
      staffId: invoice.staffId,
      items: invoice.items.map(({ productName, unitPrice, quantity }) => ({
        productName,
        unitPrice,
        quantity,
      })),
      totalAmount: invoice.totalAmount.toString(),
      paymentMethod: invoice.paymentMethod,
      paidAt: new Date(invoice.paidAt),
    });
  }

  static toDomain(row: InvoiceOrmEntity): Invoice {
    const invoice = new Invoice({
      id: row.id,
      checkoutId: row.checkoutId,
      orderId: row.orderId,
      tableId: row.tableId,
      staffId: row.staffId,
      items: row.items,
      paymentMethod: row.paymentMethod,
      paidAt: row.paidAt.toISOString(),
    });
    if (
      typeof row.totalAmount !== 'string' ||
      !/^\d+$/.test(row.totalAmount) ||
      BigInt(row.totalAmount) !== BigInt(invoice.totalAmount)
    )
      throw new Error('Stored invoice total does not match its snapshots');
    return invoice;
  }
}
