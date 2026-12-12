import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { calculateBookingTotal, decimalToNumber } from '../../src/utils/money';
import { normalizeEmail, normalizeEventCode } from '../../src/utils/normalization';

describe('money utilities', () => {
  it('calculates exact decimal totals without floating-point drift', () => {
    const total = calculateBookingTotal('19.99', 3);
    expect(total.toFixed(2)).toBe('59.97');

    const exact = calculateBookingTotal(new Prisma.Decimal('0.10'), 3);
    expect(exact.toFixed(2)).toBe('0.30');
    expect(decimalToNumber(exact)).toBe(0.3);
  });

  it('rejects non-positive or fractional ticket counts and negative prices', () => {
    expect(() => calculateBookingTotal('100.00', 0)).toThrow();
    expect(() => calculateBookingTotal('100.00', -2)).toThrow();
    expect(() => calculateBookingTotal('100.00', 1.5)).toThrow();
    expect(() => calculateBookingTotal('-1.00', 1)).toThrow();
  });
});

describe('normalization utilities', () => {
  it('normalizes email to trimmed lowercase', () => {
    expect(normalizeEmail('  User.Name+Tag@Example.COM  ')).toBe('user.name+tag@example.com');
  });

  it('normalizes event code to trimmed uppercase', () => {
    expect(normalizeEventCode('  evt-ces-2026  ')).toBe('EVT-CES-2026');
  });
});
