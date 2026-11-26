import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteDatabase } from '../../src/sync-test/database/deleteDatabase';

describe('deleteDatabase', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('removes the OPFS file and its sidecars and leaves other databases alone', async () => {
    const removeEntry = vi.fn<(name: string) => Promise<void>>(async () => {});
    async function* keys() {
      yield 'powersync-project.db';
      yield 'powersync-sync-diagnostics.db';
      yield 'powersync-sync-diagnostics.db-journal';
      yield 'powersync-sync-diagnostics.database';
    }
    vi.stubGlobal('navigator', { storage: { getDirectory: async () => ({ keys, removeEntry }) } });
    vi.stubGlobal('indexedDB', undefined);

    await deleteDatabase('powersync-sync-diagnostics.db');

    expect(removeEntry.mock.calls.map(([name]) => name)).toEqual([
      'powersync-sync-diagnostics.db',
      'powersync-sync-diagnostics.db-journal'
    ]);
  });

  it('removes the IndexedDB databases the IDB backend keeps for the file', async () => {
    const deleteDatabaseRequest = vi.fn<(name: string) => IDBOpenDBRequest>(() => {
      const request = {} as IDBOpenDBRequest;
      queueMicrotask(() => request.onsuccess?.(new Event('success')));
      return request;
    });
    vi.stubGlobal('navigator', { storage: {} });
    vi.stubGlobal('indexedDB', {
      databases: async () => [{ name: '/powersync-sync-diagnostics.db' }, { name: '/powersync-project.db' }],
      deleteDatabase: deleteDatabaseRequest
    });

    await deleteDatabase('powersync-sync-diagnostics.db');

    expect(deleteDatabaseRequest.mock.calls.map(([name]) => name)).toEqual(['/powersync-sync-diagnostics.db']);
  });

  it('refuses to open old data when another tab blocks deletion', async () => {
    vi.stubGlobal('indexedDB', {
      databases: async () => [{ name: '/powersync-sync-diagnostics.db' }],
      deleteDatabase: () => {
        const request = {} as IDBOpenDBRequest;
        queueMicrotask(() => request.onblocked?.(new Event('blocked') as IDBVersionChangeEvent));
        return request;
      }
    });

    await expect(deleteDatabase('powersync-sync-diagnostics.db')).rejects.toThrow('Close other Sync Test tabs');
  });
});
