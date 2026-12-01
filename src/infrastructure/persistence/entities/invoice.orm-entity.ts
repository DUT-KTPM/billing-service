import { Check, Column, Entity, Index, PrimaryColumn, Unique } from 'typeorm';
import { PaymentMethod } from '../../../domain/enums/payment-method';

@Entity('invoices')
@Unique('uq_invoices_checkout_id', ['checkoutId'])
@Unique('uq_invoices_order_id', ['orderId'])
@Check(
  'ck_invoices_items',
  "CASE WHEN jsonb_typeof(items) = 'array' THEN jsonb_array_length(items) > 0 ELSE false END",
)
@Check(
  'ck_invoices_total_amount',
  'total_amount BETWEEN 1 AND 9007199254740991',
)
@Check(
  'ck_invoices_payment_method',
  "payment_method IN ('CASH', 'BANK_TRANSFER')",
)
@Index('idx_invoices_paid_at', ['paidAt'])
export class InvoiceOrmEntity {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'pk_invoices' })
  id!: string;

  @Column('uuid', { name: 'checkout_id' })
  checkoutId!: string;

  @Column('uuid', { name: 'order_id' })
  orderId!: string;

  @Column('uuid', { name: 'table_id' })
  tableId!: string;

  @Column('uuid', { name: 'staff_id' })
  staffId!: string;

  @Column('jsonb')
  items!: { productName: string; unitPrice: number; quantity: number }[];

  // PostgreSQL BIGINT stays a string until the mapper checks the exact value.
  @Column('bigint', { name: 'total_amount' })
  totalAmount!: string;

  @Column('varchar', { name: 'payment_method', length: 20 })
  paymentMethod!: PaymentMethod;

  @Column('timestamptz', { name: 'paid_at' })
  paidAt!: Date;
}
