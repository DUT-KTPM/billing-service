import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod } from '../../../domain/enums/payment-method';

export class InvoiceItemDto {
  @ApiProperty()
  productName!: string;
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  unitPrice!: number;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  quantity!: number;
}

export class InvoiceDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;
  @ApiProperty({ format: 'uuid' })
  orderId!: string;
  @ApiProperty({ format: 'uuid' })
  tableId!: string;
  @ApiProperty({ format: 'uuid' })
  staffId!: string;
  @ApiProperty({ format: 'uuid' })
  checkoutId!: string;
  @ApiProperty({ enum: PaymentMethod })
  paymentMethod!: PaymentMethod;
  @ApiProperty({ format: 'date-time' })
  paidAt!: string;
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  totalAmount!: number;
  @ApiProperty({ type: [InvoiceItemDto], minItems: 1 })
  items!: InvoiceItemDto[];
}

export class InvoiceResponseDto {
  @ApiProperty({ type: InvoiceDto })
  data!: InvoiceDto;
}

export class InvoicePageMetaDto {
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  page!: number;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 100 })
  limit!: number;
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  total!: number;
}

export class InvoiceListResponseDto {
  @ApiProperty({ type: [InvoiceDto] })
  data!: InvoiceDto[];
  @ApiProperty({ type: InvoicePageMetaDto })
  meta!: InvoicePageMetaDto;
}

export class DailyRevenueDto {
  @ApiProperty({ format: 'date' })
  date!: string;
  @ApiProperty({ enum: ['Asia/Ho_Chi_Minh'] })
  timezone!: 'Asia/Ho_Chi_Minh';
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  totalRevenue!: number;
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  invoiceCount!: number;
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  cashRevenue!: number;
  @ApiProperty({
    type: 'integer',
    minimum: 0,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  bankTransferRevenue!: number;
}

export class DailyRevenueResponseDto {
  @ApiProperty({ type: DailyRevenueDto })
  data!: DailyRevenueDto;
}

export class PreviewItemDto extends InvoiceItemDto {
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  subtotal!: number;
}

export class PreviewDto {
  @ApiProperty({ format: 'uuid' })
  orderId!: string;
  @ApiProperty({ type: 'integer', minimum: 1, maximum: 2147483647 })
  orderVersion!: number;
  @ApiProperty({ type: [PreviewItemDto], minItems: 1 })
  items!: PreviewItemDto[];
  @ApiProperty({
    type: 'integer',
    minimum: 1,
    maximum: Number.MAX_SAFE_INTEGER,
  })
  totalAmount!: number;
}

export class PreviewResponseDto {
  @ApiProperty({ type: PreviewDto })
  data!: PreviewDto;
}

export class BillingErrorDto {
  @ApiProperty()
  code!: string;
  @ApiProperty()
  message!: string;
  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  details!: Record<string, unknown> | null;
}

export class BillingErrorResponseDto {
  @ApiProperty({ type: BillingErrorDto })
  error!: BillingErrorDto;
}
