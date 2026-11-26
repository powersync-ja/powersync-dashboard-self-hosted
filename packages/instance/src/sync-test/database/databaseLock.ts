/** The Web Lock a session holds while it has the diagnostics database file open. */
const DATABASE_LOCK_NAME = 'powersync-sync-diagnostics:database';

/** Long enough for this tab's previous session to finish closing; a lock held past it is another tab's. */
export const DATABASE_LOCK_TIMEOUT_MS = 5_000;

export const DATABASE_IN_USE_MESSAGE =
  'Sync Test has a client connected in another tab. Disconnect it there, then connect here.';

/**
 * Waits until no other session has the diagnostics database open, then holds it until the returned
 * release is called. Every tab shares the one file, so without it a second tab would delete the file
 * a first one is syncing into, and a quick reconnect would open it before the last session closed.
 * Web Locks need a secure context, like OPFS: over plain HTTP, where IndexedDB stores the file, tabs
 * are not kept apart.
 */
export function acquireDatabaseLock(): Promise<() => void> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) {
    return Promise.resolve(() => {});
  }
  return new Promise((resolve, reject) => {
    navigator.locks
      .request(
        DATABASE_LOCK_NAME,
        { signal: AbortSignal.timeout(DATABASE_LOCK_TIMEOUT_MS) },
        () => new Promise<void>((release) => resolve(() => release()))
      )
      .catch((cause: unknown) => {
        const isHeldElsewhere = cause instanceof DOMException && cause.name === 'TimeoutError';
        reject(isHeldElsewhere ? new Error(DATABASE_IN_USE_MESSAGE) : cause);
      });
  });
}
