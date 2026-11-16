/**
 * @fileoverview What the editor holds of the Sync Config Draft, and when it is persisted
 * @module sync-config/editor/useSyncConfigDraftBuffer
 */

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SyncConfigDraft, SyncConfigDraftStore } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import { useIsMountedRef } from './useIsMountedRef';

/** How long typing pauses before the draft is saved */
export const SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS = 500;

/**
 * The buffer's content lifecycle.
 *
 * - `empty`: nothing to show yet.
 * - `seeded`: a presented starting point (template, deployed copy) or a mirror of the persisted
 *   draft — never user work.
 * - `edited`: user-authored content not yet confirmed as persisted.
 *
 * `pendingPersist` carries the content most recently handed to persistence, so its echo through
 * the draft query can be told apart from an external change. A draft must only ever exist because
 * the user edited something, which is why only `edited` (or an existing draft) allows a write.
 */
type DraftBufferContentState =
  | { kind: 'empty'; content: null; pendingPersist: null }
  | { kind: 'seeded'; content: string; pendingPersist: string | null }
  | { kind: 'edited'; content: string; pendingPersist: string | null };

const EMPTY_BUFFER: DraftBufferContentState = { kind: 'empty', content: null, pendingPersist: null };

/** The instance a write is for, and the store that keeps its draft. */
interface DraftTarget {
  instanceId: string;
  store: SyncConfigDraftStore;
}

/** A save waiting for typing to pause, for the instance it was typed for. */
interface PendingSave {
  timer: ReturnType<typeof setTimeout>;
  target: DraftTarget;
  content: string;
}

const logSaveFailure = (error: unknown) => {
  console.error('Failed to save the Sync Config Draft:', error);
};

export interface UseSyncConfigDraftBufferOptions {
  /** The persisted draft: `null` when there is none, `undefined` while it loads */
  draft: SyncConfigDraft | null | undefined;
}

export interface SyncConfigDraftBuffer {
  localDraftContent: string | null;
  /** Whether the buffer holds user-authored edits not yet confirmed as persisted. */
  hasLocalDraftEdits: boolean;
  isSaving: boolean;
  /** Takes a user edit and saves it once typing pauses. */
  saveDraft: (content: string) => void;
  /** Saves the latest content now, unless nothing user-authored would be saved, and returns it. */
  flushDraft: (content?: string) => Promise<string>;
  /** Shows content without saving it; the draft is only created once the user edits. */
  seedDraftContent: (content: string) => void;
  /**
   * Saves content straight away — for drafts the app creates, such as a migration — and shows it
   * while the editor is still open. Returns whether it is.
   */
  replaceDraftContent: (content: string) => boolean;
  /**
   * Deletes the draft, first cancelling the pending save and emptying the buffer while the editor
   * is still open. Resolves to whether it emptied the editor and the editor is still open.
   */
  discardDraft: (options?: DiscardDraftOptions) => Promise<boolean>;
}

export interface DiscardDraftOptions {
  /**
   * Discards only a draft that still holds this content, as after deploying it: newer edits,
   * in this editor or saved since, are kept.
   */
  ifContent?: string;
}

export function useSyncConfigDraftBuffer({ draft }: UseSyncConfigDraftBufferOptions): SyncConfigDraftBuffer {
  const { instanceId, syncConfigDrafts } = useInstanceData();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [bufferState, setBufferState] = useState<DraftBufferContentState>(EMPTY_BUFFER);
  const isMountedRef = useIsMountedRef();

  // Mirrors `buffer` so callbacks and effect cleanups read the current value without re-binding.
  // Updated only through setBuffer.
  const bufferRef = useRef<DraftBufferContentState>(EMPTY_BUFFER);
  const pendingSaveRef = useRef<PendingSave | null>(null);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingDiscardsRef = useRef(new Set<DraftTarget>());
  const savesInFlightRef = useRef(0);

  const hasDraft = draft != null;
  const draftContent = draft?.content;

  const setBuffer = useCallback((next: DraftBufferContentState) => {
    bufferRef.current = next;
    // The buffer follows the persisted draft as it arrives, from an effect; a single update.
    // eslint-disable-next-line @eslint-react/set-state-in-effect
    setBufferState(next);
  }, []);

  /**
   * Runs draft writes one at a time, in the order they were asked for, so a discard is never
   * overtaken by a save that started before it. Each write then reads the draft again, so the
   * buffer sees its echo even from a store that doesn't notify.
   */
  const enqueueWrite = useCallback(
    (target: DraftTarget, write: (store: SyncConfigDraftStore) => Promise<void>) => {
      const run = writeQueueRef.current
        .then(() => write(target.store))
        .then(() =>
          queryClient.invalidateQueries({
            queryKey: instanceDataKeys.syncConfigDraft(target.instanceId),
            exact: true
          })
        );
      writeQueueRef.current = run.catch(() => undefined);
      return run;
    },
    [queryClient]
  );

  const persist = useCallback(
    (target: DraftTarget, content: string) => {
      savesInFlightRef.current++;
      return enqueueWrite(target, (store) => store.save(content)).finally(() => {
        savesInFlightRef.current--;
        if (savesInFlightRef.current === 0 && pendingSaveRef.current === null) {
          setIsSaving(false);
        }
      });
    },
    [enqueueWrite]
  );

  /** Drops the pending save, reporting whether there was one. */
  const cancelPendingSave = useCallback(() => {
    const pending = pendingSaveRef.current;
    if (!pending) {
      return false;
    }
    clearTimeout(pending.timer);
    pendingSaveRef.current = null;
    return true;
  }, []);

  /** Saves the pending content now, to the instance it was typed for. */
  const writePendingSave = useCallback(() => {
    const pending = pendingSaveRef.current;
    if (!pending) {
      return;
    }
    cancelPendingSave();
    persist(pending.target, pending.content).catch(logSaveFailure);
  }, [cancelPendingSave, persist]);

  const flushDraft = useCallback(
    async (content?: string) => {
      const nextContent = content ?? bufferRef.current.content ?? draftContent ?? '';
      const hadPendingSave = cancelPendingSave();

      // Nothing user-authored and no draft: persisting here would create a draft as a side effect
      // of a flush (mode switch, validate) on seeded content. Hand the content back without writing.
      const canPersist = hasDraft || bufferRef.current.kind === 'edited' || hadPendingSave;
      if (!canPersist) {
        return nextContent;
      }

      setBuffer({
        kind: bufferRef.current.kind === 'edited' ? 'edited' : 'seeded',
        content: bufferRef.current.content ?? nextContent,
        pendingPersist: nextContent
      });
      setIsSaving(true);

      await persist({ instanceId, store: syncConfigDrafts }, nextContent);

      return nextContent;
    },
    [cancelPendingSave, draftContent, hasDraft, instanceId, persist, setBuffer, syncConfigDrafts]
  );

  const seedDraftContent = useCallback(
    (content: string) => {
      setBuffer({ kind: 'seeded', content, pendingPersist: null });
    },
    [setBuffer]
  );

  const replaceDraftContent = useCallback(
    (content: string) => {
      const isMounted = isMountedRef.current;
      if (isMounted) {
        cancelPendingSave();
        setBuffer({ kind: 'seeded', content, pendingPersist: content });
        setIsSaving(true);
      }
      persist({ instanceId, store: syncConfigDrafts }, content).catch(logSaveFailure);
      return isMounted;
    },
    [cancelPendingSave, instanceId, isMountedRef, persist, setBuffer, syncConfigDrafts]
  );

  const saveDraft = useCallback(
    (content: string) => {
      setBuffer({ kind: 'edited', content, pendingPersist: content });
      setIsSaving(true);
      cancelPendingSave();
      pendingSaveRef.current = {
        timer: setTimeout(writePendingSave, SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS),
        target: { instanceId, store: syncConfigDrafts },
        content
      };
    },
    [cancelPendingSave, instanceId, setBuffer, syncConfigDrafts, writePendingSave]
  );

  const discardDraft = useCallback(
    async ({ ifContent }: DiscardDraftOptions = {}) => {
      const target = { instanceId, store: syncConfigDrafts };
      const buffer = bufferRef.current;
      const hasNewerEdits = ifContent !== undefined && buffer.kind === 'edited' && buffer.content !== ifContent;
      const clearsEditor = isMountedRef.current && !hasNewerEdits;
      if (clearsEditor) {
        pendingDiscardsRef.current.add(target);
        cancelPendingSave();
        setBuffer(EMPTY_BUFFER);
        setIsSaving(false);
      }
      try {
        // A discard that outlives the editor (a deployment finishing after it closed) still runs.
        // The pending save was written on closing, so it lands after that save. A conditional
        // discard re-reads the draft in the queue, so it never deletes a newer draft saved since,
        // by this editor or by the one opened after it.
        await enqueueWrite(target, async (store) => {
          if (ifContent !== undefined && (await store.get())?.content !== ifContent) {
            return;
          }
          await store.discard();
        });
        return clearsEditor && isMountedRef.current;
      } finally {
        pendingDiscardsRef.current.delete(target);
      }
    },
    [cancelPendingSave, enqueueWrite, instanceId, isMountedRef, setBuffer, syncConfigDrafts]
  );

  useEffect(() => {
    // Earlier saves still echo while a discard waits in the write queue. They must not refill
    // the cleared buffer; newer user edits enter through saveDraft and keep their own save.
    if (pendingDiscardsRef.current.size > 0) {
      return;
    }
    const current = bufferRef.current;

    if (!hasDraft) {
      // Keep any seeded/local buffer as-is: blanking it here would erase the editor whenever the
      // draft is absent (deleted in another tab, or not yet written). Only the pending-persist
      // marker is stale without a draft.
      if (current.pendingPersist != null) {
        setBuffer({ ...current, pendingPersist: null });
      }
      return;
    }

    const persistedDraft = draftContent ?? '';
    const isOwnWriteEcho = persistedDraft === current.pendingPersist;

    // Our own write echoing back confirms the edits are persisted; anything else only overwrites
    // the buffer when it holds no unconfirmed user work.
    if (isOwnWriteEcho || current.kind !== 'edited') {
      if (current.kind === 'seeded' && current.content === persistedDraft && current.pendingPersist == null) {
        return;
      }
      setBuffer({ kind: 'seeded', content: persistedDraft, pendingPersist: null });
    }
  }, [draftContent, hasDraft, setBuffer]);

  // Leaving the page saves what is still waiting for typing to pause.
  useEffect(() => writePendingSave, [writePendingSave]);

  return {
    localDraftContent: bufferState.content,
    hasLocalDraftEdits: bufferState.kind === 'edited',
    isSaving,
    saveDraft,
    flushDraft,
    seedDraftContent,
    replaceDraftContent,
    discardDraft
  };
}
