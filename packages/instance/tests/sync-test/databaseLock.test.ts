import { afterEach, describe, expect, it, vi } from 'vitest';
import { acquireDatabaseLock, DATABASE_IN_USE_MESSAGE } from '../../src/sync-test/database/databaseLock';

/** A lock manager with one lock, where a request made while it is held fails as a timed-out one does. */
function createLocks() {
  let isHeld = false;
  return {
    request: vi.fn(async (_name: string, _options: { signal: AbortSignal }, callback: () => Promise<void>) => {
      if (isHeld) {
        throw new DOMException('The lock request timed out.', 'TimeoutError');
      }
      isHeld = true;
      await callback().finally(() => {
        isHeld = false;
      });
    })
  };
}

describe('acquireDatabaseLock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('holds the database until released, and says another tab has it while it stays held', async () => {
    const locks = createLocks();
    vi.stubGlobal('navigator', { locks });

    const release = await acquireDatabaseLock();
    await expect(acquireDatabaseLock()).rejects.toThrow(DATABASE_IN_USE_MESSAGE);
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));

    await expect(acquireDatabaseLock()).resolves.toEqual(expect.any(Function));
  });
});
