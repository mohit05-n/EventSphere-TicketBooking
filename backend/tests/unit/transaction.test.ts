import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { prisma } from '../../src/config/prisma';
import { runSerializableTransaction } from '../../src/utils/transaction';

describe('runSerializableTransaction', () => {
  it('retries on Prisma P2034 write conflict and succeeds when subsequent attempt passes', async () => {
    const conflictErr = new Prisma.PrismaClientKnownRequestError('Write conflict', {
      code: 'P2034',
      clientVersion: '6.19.3',
    });

    const spy = vi
      .spyOn(prisma, '$transaction')
      .mockRejectedValueOnce(conflictErr)
      .mockResolvedValueOnce('ok');

    const result = await runSerializableTransaction(async () => 'ok', 3);
    expect(result).toBe('ok');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('does not retry non-transient errors', async () => {
    const spy = vi
      .spyOn(prisma, '$transaction')
      .mockRejectedValueOnce(new Error('Validation error'));

    await expect(runSerializableTransaction(async () => 'ok', 3)).rejects.toThrow(
      'Validation error',
    );
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
