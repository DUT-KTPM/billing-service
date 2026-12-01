import type { InvoiceDateRange } from '../repositories/invoice.repository.interface';

/** A calendar date in the cafe's business timezone, independent of host TZ. */
export class BillingDay {
  static readonly TIMEZONE = 'Asia/Ho_Chi_Minh';

  private constructor(readonly date: string) {}

  static from(date: string): BillingDay {
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      date.startsWith('0000-')
    )
      throw new Error('Invalid billing date');
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (
      !Number.isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
    )
      throw new Error('Invalid billing date');
    return new BillingDay(date);
  }

  toRange(): InvoiceDateRange {
    const start = new Date(`${this.date}T00:00:00.000Z`);
    const next = new Date(start);
    next.setUTCDate(next.getUTCDate() + 1);
    return {
      fromInclusive: this.localMidnight(start).toISOString(),
      toExclusive: this.localMidnight(next).toISOString(),
    };
  }

  private localMidnight(calendarDate: Date): Date {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: BillingDay.TIMEZONE,
      calendar: 'iso8601',
      numberingSystem: 'latn',
      year: 'numeric',
      era: 'short',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    let instant = calendarDate.getTime();
    // Convert the local calendar midnight to an instant using the IANA offset,
    // including historical offsets rather than assuming a permanent UTC+07.
    for (let attempt = 0; attempt < 3; attempt++) {
      const parts = formatter.formatToParts(new Date(instant));
      const part = (name: string) =>
        Number(parts.find((p) => p.type === name)?.value);
      const local = new Date(0);
      const year =
        parts.find((p) => p.type === 'era')?.value === 'BC'
          ? 1 - part('year')
          : part('year');
      local.setUTCFullYear(year, part('month') - 1, part('day'));
      local.setUTCHours(part('hour'), part('minute'), part('second'), 0);
      const correction = calendarDate.getTime() - local.getTime();
      if (correction === 0) return new Date(instant);
      instant += correction;
    }
    throw new Error('Cannot resolve billing day boundary');
  }
}
