export interface CheckoutRuntime {
  newInvoiceId(): string;
  now(): string;
}
