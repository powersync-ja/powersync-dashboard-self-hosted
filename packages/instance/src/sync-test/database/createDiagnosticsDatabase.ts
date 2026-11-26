import { createConsoleLogger, LogLevels, PowerSyncDatabase, Schema, WASQLiteVFS } from '@powersync/web';
import { z } from 'zod';
import { deleteDatabase } from './deleteDatabase';

/** One database file per browser, reused across sessions; a new instance or subject deletes it before connecting. */
export const DIAGNOSTICS_DB_FILENAME = 'powersync-sync-diagnostics.db';

/**
 * OPFS needs a secure context. Production is HTTPS; a local dev proxy such as `http://dashboard.powersync.test`
 * is not, and there the only storage the SDK can open is IndexedDB.
 */
function isOpfsAvailable(): boolean {
  return (
    typeof window !== 'undefined' && window.isSecureContext && typeof navigator.storage?.getDirectory === 'function'
  );
}

/** User-Agent Client Hints, which only Chromium implements, so the DOM lib does not type them. */
const userAgentDataSchema = z.object({ brands: z.array(z.object({ brand: z.string() })) });

/** The write-ahead VFS needs an OPFS access handle mode only Chromium has; only Chromium reports a "Chromium" brand. */
function isWriteAheadAvailable(): boolean {
  const userAgentData = 'userAgentData' in navigator ? navigator.userAgentData : undefined;
  const brands = userAgentDataSchema.safeParse(userAgentData).data?.brands ?? [];
  return brands.some(({ brand }) => brand === 'Chromium');
}

/**
 * The fastest storage the browser offers: OPFS with a write-ahead log on Chromium, which lets
 * DevTools read while the client writes a download; plain OPFS on other browsers; IndexedDB outside
 * secure contexts. OPFS stays fast on databases past a gigabyte, where IndexedDB does not.
 */
export function selectDiagnosticsVfs(): WASQLiteVFS {
  if (!isOpfsAvailable()) {
    return WASQLiteVFS.IDBBatchAtomicVFS;
  }
  return isWriteAheadAvailable() ? WASQLiteVFS.OPFSWriteAheadVFS : WASQLiteVFS.OPFSCoopSyncVFS;
}

/**
 * A headless client for inspecting what an instance syncs, stored with `vfs`. It starts with no
 * schema: the tables are inferred from the oplog as data arrives (see `inferSchema.ts`). Logs go to
 * the console at debug so the DevTools Logs tab, which wraps this logger, sees every sync line.
 */
export function createDiagnosticsDatabase(vfs: WASQLiteVFS): PowerSyncDatabase {
  const db = new PowerSyncDatabase({
    schema: new Schema([]),
    database: {
      dbFilename: DIAGNOSTICS_DB_FILENAME,
      vfs,
      enableMultiTabs: false
    },
    logger: createConsoleLogger({ prefix: 'Sync Test', minLevel: LogLevels.debug })
  });
  lastOpenedDatabase = db;
  return db;
}

/** The database this tab opened last, kept so signing out can close it: an open OPFS file cannot be deleted. */
let lastOpenedDatabase: PowerSyncDatabase | null = null;

/**
 * Deletes what the last session synced: it holds another user's data, which should not outlive the
 * dashboard session that viewed it. A session open in this tab is closed first; one open in another
 * tab keeps its file until it closes.
 */
export async function deleteDiagnosticsDatabase(): Promise<void> {
  // Closing disconnects too. It resolves on a database already closed, and rejects on one that failed to open.
  await lastOpenedDatabase?.close().catch(() => undefined);
  lastOpenedDatabase = null;
  await deleteDatabase(DIAGNOSTICS_DB_FILENAME);
}
