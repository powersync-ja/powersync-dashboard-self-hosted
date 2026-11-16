/**
 * @fileoverview Sync Config Drafts kept in this browser
 * @module service/browser-draft-store
 *
 * A Sync Config Draft lives in one browser (CONTEXT.md). The self-hosted dashboard has no storage of
 * its own, so drafts go to `localStorage`, which survives navigation and reloads and is shared with
 * the browser's other tabs on the dashboard's origin.
 */

import type { SyncConfigDraft, SyncConfigDraftStore } from '@powersync-dashboard/instance';
import { z } from 'zod';

const storedDraft = z.object({
  content: z.string(),
  savedAt: z.iso.datetime().optional()
});

export const draftStorageKey = (instanceId: string) => `powersync-dashboard:sync-config-draft:${instanceId}`;

/** The browser's storage, or `undefined` where it is unavailable (some private modes, blocked cookies). */
export const getBrowserStorage = (): Storage | undefined => {
  try {
    const storage = globalThis.localStorage;
    // Accessing it can throw, and so can writing when storage is disabled.
    const probe = '__powersync-dashboard-storage-probe__';
    storage.setItem(probe, probe);
    storage.removeItem(probe);
    return storage;
  } catch {
    return undefined;
  }
};

export interface BrowserDraftStoreOptions {
  instanceId: string;
  /** Where drafts persist. Without it they are kept in memory, so a reload loses them. */
  storage?: Storage;
  /** Where another tab's changes are announced; `window` in the browser */
  events?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

export function createBrowserDraftStore({
  instanceId,
  storage,
  events
}: BrowserDraftStoreOptions): SyncConfigDraftStore {
  const key = draftStorageKey(instanceId);
  let memory: string | null = null;

  const read = () => (storage ? storage.getItem(key) : memory);
  const write = (value: string | null) => {
    if (!storage) {
      memory = value;
      return;
    }
    if (value === null) {
      storage.removeItem(key);
      return;
    }
    try {
      storage.setItem(key, value);
    } catch (error) {
      throw new Error('The draft couldn’t be saved in this browser. Its storage may be full.', { cause: error });
    }
  };

  return {
    async get(): Promise<SyncConfigDraft | null> {
      const value = read();
      if (value === null) {
        return null;
      }
      let json: unknown;
      try {
        json = JSON.parse(value);
      } catch {
        return null;
      }
      const draft = storedDraft.safeParse(json);
      if (!draft.success) {
        return null;
      }
      return {
        content: draft.data.content,
        ...(draft.data.savedAt ? { savedAt: new Date(draft.data.savedAt) } : {})
      };
    },
    async save(content) {
      write(JSON.stringify({ content, savedAt: new Date().toISOString() }));
    },
    async discard() {
      write(null);
    },
    subscribe: events
      ? (onChange) => {
          // Fired only for changes made in another tab; this tab's writes are already known.
          const handleStorage = (event: StorageEvent) => {
            if (event.key === key || event.key === null) {
              onChange();
            }
          };
          events.addEventListener('storage', handleStorage);
          return () => events.removeEventListener('storage', handleStorage);
        }
      : undefined
  };
}
