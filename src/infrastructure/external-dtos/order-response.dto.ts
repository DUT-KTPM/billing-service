import type { InvoiceItemData } from '../../domain/value-objects/invoice-item-snapshot';
import { isRecord } from '../gateways/internal-http.client';

export function isPositiveInteger(
  value: unknown,
  max = Number.MAX_SAFE_INTEGER,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= max
  );
}

export function isOrderVersion(value: unknown): value is number {
  return isPositiveInteger(value, 2147483647);
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function parseOrderItems(value: unknown): InvoiceItemData[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: InvoiceItemData[] = [];
  for (const item of value as unknown[]) {
    if (
      !isRecord(item) ||
      typeof item.productName !== 'string' ||
      !item.productName.trim() ||
      !isPositiveInteger(item.unitPrice) ||
      !isPositiveInteger(item.quantity, 2147483647)
    )
      return undefined;
    items.push({
      productName: item.productName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    });
  }
  return items;
}
