import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

const RETRYABLE_PG_CODES = new Set(['40001', '40P01']);

function isRetryableTransactionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2034') {
      return true;
    }
    const metaCode = typeof err.meta?.code === 'string' ? err.meta.code : undefined;
    if (metaCode && RETRYABLE_PG_CODES.has(metaCode)) {
      return true;
    }
  }
  return false;
}

export async function runSerializableTransaction<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 10000,
      });
    } catch (err) {
      if (attempt >= maxAttempts || !isRetryableTransactionError(err)) {
        throw err;
      }
    }
  }
}
