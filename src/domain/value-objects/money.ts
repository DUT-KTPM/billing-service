export class Money {
  private constructor(private readonly amount: bigint) {}

  static from(amount: number): Money {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error('Invalid money amount');
    }
    return new Money(BigInt(amount));
  }

  add(other: Money): Money {
    return Money.checked(this.amount + other.amount);
  }

  multiply(quantity: number): Money {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647) {
      throw new Error('Invalid quantity');
    }
    return Money.checked(this.amount * BigInt(quantity));
  }

  toNumber(): number {
    return Number(this.amount);
  }

  private static checked(amount: bigint): Money {
    if (amount > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('Money exceeds supported range');
    }
    return new Money(amount);
  }
}
