/// <reference lib="dom.asynciterable" />

/** Removes the database's OPFS files: the file itself and any sidecar (journal, WAL) the VFS keeps beside it. */
async function deleteOpfsFiles(dbFilename: string): Promise<void> {
  if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function') {
    return;
  }
  const root = await navigator.storage.getDirectory();
  const names: string[] = [];
  for await (const name of root.keys()) {
    if (name === dbFilename || name.startsWith(`${dbFilename}-`)) {
      names.push(name);
    }
  }
  await Promise.all(names.map((name) => root.removeEntry(name, { recursive: true })));
}

/**
 * Removes the IndexedDB databases the IDB VFS stored the file in. A deletion that another connection
 * still blocks completes once that connection closes, so a new session must stop instead of opening the old data.
 */
async function deleteIndexedDbDatabases(dbFilename: string): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return;
  }
  // Older browsers cannot enumerate databases. The SDK uses the filename as its VFS name.
  const databases =
    typeof indexedDB.databases === 'function'
      ? await indexedDB.databases()
      : [{ name: dbFilename }, { name: `/${dbFilename}` }];
  const names = databases.map(({ name }) => name).filter((name): name is string => !!name && name.includes(dbFilename));
  await Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.deleteDatabase(name);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(new Error('Could not clear the previous Sync Test database.'));
          request.onblocked = () => reject(new Error('Close other Sync Test tabs before connecting again.'));
        })
    )
  );
}

/**
 * Deletes the diagnostics database's storage, whichever backend holds it. Dropping files takes
 * milliseconds however large the database is, where deleting its rows can hang the page for
 * minutes. The database must be closed first.
 */
export async function deleteDatabase(dbFilename: string): Promise<void> {
  await Promise.all([deleteOpfsFiles(dbFilename), deleteIndexedDbDatabases(dbFilename)]);
}
