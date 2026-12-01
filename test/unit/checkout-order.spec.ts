import { Invoice } from '../../src/domain/entities/invoice';
import { PaymentMethod } from '../../src/domain/enums/payment-method';
import { InvoiceConflictError } from '../../src/domain/repositories/invoice.repository.interface';
import { BillingError } from '../../src/application/errors/billing.error';
import { billingFixture, ids, input } from '../support/billing-fixture';

describe('CheckoutOrderUseCase', () => {
  it('waits for a confirmed invoice commit before mark-paid and release', async () => {
    const f = billingFixture();
    let confirmCommit!: () => void;
    const committed = new Promise<void>((resolve) => {
      confirmCommit = resolve;
    });
    let insertStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      insertStarted = resolve;
    });
    jest.mocked(f.repository.insert).mockImplementation(async (invoice) => {
      insertStarted();
      await committed;
      f.saved.push(invoice);
    });
    const checkout = f.useCase.execute(input());
    await started;
    expect(f.orders.markPaid).not.toHaveBeenCalled();
    expect(f.tables.release).not.toHaveBeenCalled();
    confirmCommit();
    expect((await checkout).replayed).toBe(false);
    expect(f.orders.markPaid).toHaveBeenCalledTimes(1);
    expect(f.tables.release).toHaveBeenCalledTimes(1);
  });
  it('recognizes the same checkout committed between the initial two reads', async () => {
    const f = billingFixture();
    await f.useCase.execute(input());
    jest.clearAllMocks();
    jest.mocked(f.repository.findByCheckoutId).mockResolvedValueOnce(null);
    expect((await f.useCase.execute(input())).replayed).toBe(true);
    expect(f.orders.prepareCheckout).not.toHaveBeenCalled();
  });
  it('prepares, commits invoice, marks paid and releases the matching owner in order', async () => {
    const f = billingFixture();
    const steps: string[] = [];
    jest.mocked(f.orders.prepareCheckout).mockImplementation(async () => {
      steps.push('prepare');
      return f.prepared;
    });
    jest.mocked(f.repository.insert).mockImplementation(async (invoice) => {
      steps.push('commit');
      f.saved.push(invoice);
    });
    jest.mocked(f.orders.markPaid).mockImplementation(async () => {
      steps.push('paid');
    });
    jest.mocked(f.tables.release).mockImplementation(async () => {
      steps.push('release');
      return false;
    });
    const result = await f.useCase.execute(input());
    expect(steps).toEqual(['prepare', 'commit', 'paid', 'release']);
    expect(result.replayed).toBe(false);
    expect(result.invoice.totalAmount).toBe(60000);
    expect(f.orders.prepareCheckout).toHaveBeenCalledWith(
      ids.order,
      ids.checkout,
      1,
    );
    expect(f.tables.release).toHaveBeenCalledWith(ids.table, ids.order);
  });
  it('replays before checking the obsolete preview version and never reruns downstream calls', async () => {
    const f = billingFixture();
    await f.useCase.execute(input());
    jest.clearAllMocks();
    const result = await f.useCase.execute({
      ...input(),
      expectedOrderVersion: 99,
    });
    expect(result.replayed).toBe(true);
    expect(f.repository.insert).not.toHaveBeenCalled();
    expect(f.orders.prepareCheckout).not.toHaveBeenCalled();
    expect(f.orders.markPaid).not.toHaveBeenCalled();
    expect(f.tables.release).not.toHaveBeenCalled();
  });
  it.each([
    { expectedTotal: 1 },
    { paymentMethod: PaymentMethod.BANK_TRANSFER },
    { orderId: ids.table },
    { staffId: ids.table },
  ])('rejects changed replay payload %j', async (patch) => {
    const f = billingFixture();
    await f.useCase.execute(input());
    await expect(
      f.useCase.execute({ ...input(), ...patch }),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
    expect(f.saved).toHaveLength(1);
  });
  it('rejects another checkout for an already invoiced order', async () => {
    const f = billingFixture();
    await f.useCase.execute(input());
    await expect(
      f.useCase.execute({ ...input(), checkoutId: ids.table }),
    ).rejects.toMatchObject({ code: 'ORDER_ALREADY_PAID' });
  });
  it('does not insert on amount mismatch or abort a potentially shared checkout lock', async () => {
    const f = billingFixture();
    await expect(
      f.useCase.execute({ ...input(), expectedTotal: 1 }),
    ).rejects.toMatchObject({ code: 'PAYMENT_AMOUNT_CHANGED' });
    expect(f.repository.insert).not.toHaveBeenCalled();
    expect(f.orders.abortCheckout).not.toHaveBeenCalled();
  });
  it('does not write on prepare rejection', async () => {
    const f = billingFixture();
    jest
      .mocked(f.orders.prepareCheckout)
      .mockRejectedValue(new BillingError('VERSION_CONFLICT'));
    await expect(f.useCase.execute(input())).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    expect(f.repository.insert).not.toHaveBeenCalled();
  });
  it.each(['markPaid', 'release'] as const)(
    'preserves payment and reports reconciliation after %s fails',
    async (step) => {
      const f = billingFixture();
      if (step === 'markPaid')
        jest.mocked(f.orders.markPaid).mockRejectedValue(new Error('offline'));
      else
        jest.mocked(f.tables.release).mockRejectedValue(new Error('offline'));
      await expect(f.useCase.execute(input())).rejects.toMatchObject({
        code: 'DEPENDENCY_UNAVAILABLE',
        details: {
          paymentRecorded: true,
          invoiceId: ids.invoice,
          orderId: ids.order,
          checkoutId: ids.checkout,
          manualReconciliationRequired: true,
        },
      });
      expect(f.saved).toHaveLength(1);
      jest.clearAllMocks();
      expect((await f.useCase.execute(input())).replayed).toBe(true);
      expect(f.orders.markPaid).not.toHaveBeenCalled();
      expect(f.tables.release).not.toHaveBeenCalled();
    },
  );
  it('never aborts or marks paid on an ambiguous invoice commit', async () => {
    const f = billingFixture();
    jest.mocked(f.repository.insert).mockImplementation(async (invoice) => {
      f.saved.push(invoice);
      throw new Error('commit timeout');
    });
    await expect(f.useCase.execute(input())).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
      details: { manualReconciliationRequired: true },
    });
    expect(f.orders.abortCheckout).not.toHaveBeenCalled();
    expect(f.orders.markPaid).not.toHaveBeenCalled();
    expect((await f.useCase.execute(input())).replayed).toBe(true);
  });
  it('reads committed data after a unique race instead of writing/charging again', async () => {
    const f = billingFixture();
    jest.mocked(f.repository.insert).mockImplementation(async (invoice) => {
      f.saved.push(invoice);
      throw new InvoiceConflictError();
    });
    const result = await f.useCase.execute(input());
    expect(result.replayed).toBe(true);
    expect(f.orders.markPaid).not.toHaveBeenCalled();
  });
  it('classifies a concurrent invoice with another checkout as already paid', async () => {
    const f = billingFixture();
    jest.mocked(f.repository.insert).mockImplementation(async (invoice) => {
      f.saved.push(new Invoice({ ...invoice, checkoutId: ids.table }));
      throw new InvoiceConflictError();
    });
    await expect(f.useCase.execute(input())).rejects.toMatchObject({
      code: 'ORDER_ALREADY_PAID',
    });
  });
  it('rejects an invalid prepared identity or total before insert', async () => {
    const f = billingFixture();
    jest
      .mocked(f.orders.prepareCheckout)
      .mockResolvedValue({ ...f.prepared, totalAmount: 1 });
    await expect(f.useCase.execute(input())).rejects.toMatchObject({
      code: 'DEPENDENCY_UNAVAILABLE',
    });
    expect(f.repository.insert).not.toHaveBeenCalled();
  });
});
