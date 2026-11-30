# Billing

Billing records manually confirmed payments and retains immutable invoices.

## Language

**Invoice**: The immutable record of a payment that Staff has confirmed receiving for an Order. A recorded Invoice remains valid when updating Order or releasing Table needs manual reconciliation.

**InvoiceItemSnapshot**: The product name, recorded unit price and quantity retained on an Invoice. Later menu or order changes do not change this snapshot.

**PaymentMethod**: The method Staff confirms receiving: CASH or BANK_TRANSFER.

**Checkout**: Staff's confirmation of payment for one Order, identified by a stable checkoutId. Repeating the same confirmation returns the recorded Invoice without recording payment again.

**Preview**: The payable items and calculated total of an eligible Order before payment confirmation. A Preview does not lock the Order or record payment.
