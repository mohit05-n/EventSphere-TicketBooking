import { Prisma } from '@prisma/client';

/**
 * Computes an exact booking total using Decimal arithmetic (never floating-point).
 */
export function calculateBookingTotal(
  pricePerTicket: Prisma.Decimal | string | number,
  tickets: number,
): Prisma.Decimal {
  if (!Number.isInteger(tickets) || tickets <= 0) {
    throw new Error('Ticket quantity must be a positive whole number');
  }
  const unitPrice = new Prisma.Decimal(pricePerTicket);
  if (unitPrice.isNegative()) {
    throw new Error('Ticket price cannot be negative');
  }
  return unitPrice.mul(tickets).toDecimalPlaces(2);
}

export function decimalToNumber(value: Prisma.Decimal | string | number): number {
  return Number(new Prisma.Decimal(value).toFixed(2));
}
