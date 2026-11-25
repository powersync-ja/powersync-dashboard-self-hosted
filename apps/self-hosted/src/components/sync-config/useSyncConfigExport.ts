/**
 * @fileoverview What was last exported of the Sync Config Draft, in this browser
 * @module components/sync-config/useSyncConfigExport
 *
 * Config-managed Sync Config reaches the Service by hand: export, paste into the Service
 * configuration, restart. The dashboard sees only the export and, once the Service runs it, the
 * draft clearing. Remembering the export lets the page say the draft is on its way rather than
 * forgotten. It is kept next to the draft, so it survives the tab closing for the restart.
 */

import { useInstanceData } from '@powersync-dashboard/instance';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useSelfHostedServices } from '~/service/SelfHostedServices';

const storedExport = z.object({
  content: z.string(),
  exportedAt: z.iso.datetime()
});

interface SyncConfigExport {
  content: string;
  exportedAt: Date;
}

export const exportStorageKey = (instanceId: string) => `powersync-dashboard:sync-config-export:${instanceId}`;

const readExport = (storage: Storage | undefined, key: string): SyncConfigExport | null => {
  const value = storage?.getItem(key);
  if (value == null) {
    return null;
  }
  try {
    const parsed = storedExport.safeParse(JSON.parse(value));
    return parsed.success ? { content: parsed.data.content, exportedAt: new Date(parsed.data.exportedAt) } : null;
  } catch {
    return null;
  }
};

export interface SyncConfigExportState {
  /** When `draftContent` was exported, or `null` when it hasn't been since it last changed */
  exportedAt: Date | null;
  /** Remembers `content` as exported now. */
  recordExport: (content: string) => void;
}

export interface UseSyncConfigExportOptions {
  /** The persisted draft, or `null` when there is none */
  draftContent: string | null;
  /** Whether `draftContent` was read; before then, or after a failed read, it is `null` without the draft being gone */
  hasReadDraft: boolean;
}

export function useSyncConfigExport({ draftContent, hasReadDraft }: UseSyncConfigExportOptions): SyncConfigExportState {
  const { instanceId } = useInstanceData();
  const { storage } = useSelfHostedServices();
  const key = exportStorageKey(instanceId);
  const [lastExport, setLastExport] = useState(() => readExport(storage, key));

  // The export belongs to the draft: once the draft clears (applied or discarded), so does it.
  const isDraftGone = hasReadDraft && draftContent === null;
  useEffect(() => {
    if (!isDraftGone || lastExport === null) {
      return;
    }
    // Follows the draft clearing, which only a read of it reports; a single update.
    // eslint-disable-next-line @eslint-react/set-state-in-effect
    setLastExport(null);
    try {
      storage?.removeItem(key);
    } catch {
      // Storage became unavailable; the record is ignored without a draft anyway.
    }
  }, [isDraftGone, key, lastExport, storage]);

  const recordExport = (content: string) => {
    const next = { content, exportedAt: new Date() };
    setLastExport(next);
    try {
      storage?.setItem(key, JSON.stringify({ content, exportedAt: next.exportedAt.toISOString() }));
    } catch {
      // Only a hint: without storage it lasts until the page closes.
    }
  };

  // An edit since the export makes it stale, without anything having to clear it.
  const isDraftExported = lastExport !== null && draftContent !== null && lastExport.content === draftContent;
  return { exportedAt: isDraftExported ? lastExport.exportedAt : null, recordExport };
}
