/**
 * @fileoverview Reading, drafting and comparing an instance's sync config, for the editor
 * @module sync-config/editor/useSyncConfigDocument
 *
 * The part of the editor that holds content. `useSyncConfigEditor` adds validation, migration and
 * deployment on top.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useDiagnosticsQuery } from '../../diagnostics/diagnostics-query';
import type { SyncConfigFormat } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { detectSyncConfigFormat } from '../data/sync-config-format';
import { useSyncConfigDraftQuery } from '../data/sync-config-draft-query';
import { useSyncConfigFormat, useSyncConfigQuery } from '../data/sync-config-query';
import { SYNC_STREAMS_TEMPLATE } from '../sync-config-template';
import type {
  AvailableSources,
  DiffComparison,
  EditorMode,
  SourceId,
  SyncConfigSource
} from './sync-config-editor.types';
import { DEPLOYED_SOURCE_ID, DRAFT_SOURCE_ID, getSyncConfigSources } from './sync-config-sources';
import { type DiscardDraftOptions, useSyncConfigDraftBuffer } from './useSyncConfigDraftBuffer';

export interface UseSyncConfigDocumentOptions {
  /** Whether the editor is deploying right now; the deployed source says so. */
  isDeploying: boolean;
}

export interface SyncConfigDocument {
  /** Until both the deployed sync config and the draft are read */
  isLoading: boolean;
  /** Why the deployed sync config or the draft can't be shown */
  error: Error | null;

  /** The most recently deployed sync config, or `null` before the first deployment */
  deployedContent: string | null;
  hasDeployed: boolean;
  /** Whether the instance reports a sync config still deploying, from this editor or elsewhere */
  isDeploymentInProgress: boolean;
  /** The persisted draft, or `null` when there is none */
  draftContent: string | null;
  hasDraft: boolean;
  /** Whether there is user-authored work that differs from what is deployed */
  hasChanges: boolean;

  /** What the editor shows for the current mode and source */
  displayContent: string;
  /**
   * The format of the content being acted on, which decides Sync Rules vs Sync Streams wording
   * across the editor: the draft while editing, the deployed sync config otherwise.
   */
  format: SyncConfigFormat;
  versionLabel: string;
  sources: AvailableSources;
  selectedSource: SyncConfigSource | null;
  sourceId: SourceId;
  setSourceId: (sourceId: SourceId) => void;
  diffComparison: DiffComparison;
  setDiffComparison: (comparison: DiffComparison) => void;
  mode: EditorMode;
  /** Switches mode. Editing starts from the draft, or from the deployed config or template unsaved. */
  setMode: (mode: EditorMode) => void;

  /** Takes a user edit and saves it once typing pauses. */
  saveDraft: (content: string) => void;
  /** Saves the latest content now, unless nothing user-authored would be saved, and returns it. */
  flushDraft: (content?: string) => Promise<string>;
  /**
   * Cancels pending saves, deletes the draft, and returns to the deployed sync config. Finishing
   * after the editor closed, it still deletes the draft. With `ifContent`, it keeps newer edits.
   */
  discardDraft: (options?: DiscardDraftOptions) => Promise<void>;
  /**
   * Opens `content` as the draft and saves it — for drafts the editor creates, such as a migration.
   * Called after the editor closed, it saves the draft without showing it.
   */
  openDraft: (content: string) => void;
  isSaving: boolean;

  lastSavedAt: Date | null;
  lastDeployedAt: Date | null;
}

export function useSyncConfigDocument({ isDeploying }: UseSyncConfigDocumentOptions): SyncConfigDocument {
  const { capabilities } = useInstanceData();
  const syncConfigFormat = useSyncConfigFormat();
  const syncConfigQuery = useSyncConfigQuery();
  const draftQuery = useSyncConfigDraftQuery();
  const { data: diagnostics } = useDiagnosticsQuery();
  const draftBuffer = useSyncConfigDraftBuffer({ draft: draftQuery.data });
  const { localDraftContent, seedDraftContent, replaceDraftContent, discardDraft: discardBufferedDraft } = draftBuffer;

  const [editorMode, setEditorMode] = useState<EditorMode>('view');
  const [sourceId, setSourceId] = useState<SourceId>(DEPLOYED_SOURCE_ID);
  const [diffComparison, setDiffComparison] = useState<DiffComparison>({
    original: DEPLOYED_SOURCE_ID,
    modified: DRAFT_SOURCE_ID
  });
  const hasInitialisedRef = useRef(false);

  const viewCapability = capabilities.viewSyncConfig;
  const isLoading =
    viewCapability.status === 'unknown' ||
    (viewCapability.status === 'available' && syncConfigQuery.isPending) ||
    draftQuery.isPending;
  const unavailableError =
    viewCapability.status === 'unavailable'
      ? new Error(viewCapability.reason ?? 'The sync config can’t be shown for this instance.')
      : null;
  const error = unavailableError ?? syncConfigQuery.error ?? draftQuery.error ?? null;
  const isReady = syncConfigQuery.isSuccess && draftQuery.isSuccess;

  const draft = draftQuery.data;
  const hasDraft = draft != null;
  const draftContent = draft?.content;

  const sourcesState = getSyncConfigSources({
    syncConfig: syncConfigQuery.data,
    syncConfigFormat,
    draft,
    hasLocalDraftEdits: draftBuffer.hasLocalDraftEdits,
    localDraftContent,
    diagnostics,
    mode: editorMode,
    sourceId,
    isDeploying
  });
  const { deployedContent, hasDeployed } = sourcesState;
  const format =
    editorMode === 'edit' ? detectSyncConfigFormat(localDraftContent ?? draftContent ?? '') : syncConfigFormat;

  // An empty draft on an instance with nothing deployed carries no user work, so it gets the
  // template starting point again instead of a blank editor. A buffer that already holds content
  // is never re-seeded: right after a flush the draft hasn't echoed back yet, and seeding then
  // would overwrite the just-flushed edit with the template.
  const isDraftEffectivelyEmpty = !hasDeployed && (draftContent ?? '').trim().length === 0;
  const isBufferBlank = (localDraftContent ?? '').trim().length === 0;
  const shouldSeedEditor = (!hasDraft || isDraftEffectivelyEmpty) && isBufferBlank;

  // Seeded, never persisted: a draft must only exist once the user edits, or every visit
  // manufactures "undeployed draft changes".
  const seedEditorStartingPoint = useCallback(() => {
    seedDraftContent(deployedContent ?? SYNC_STREAMS_TEMPLATE);
  }, [deployedContent, seedDraftContent]);

  const setMode = useCallback(
    (nextMode: EditorMode) => {
      setEditorMode(nextMode);

      if (nextMode === 'edit') {
        setSourceId(DRAFT_SOURCE_ID);
        if (shouldSeedEditor) {
          seedEditorStartingPoint();
        }
        return;
      }

      setSourceId(DEPLOYED_SOURCE_ID);
    },
    [seedEditorStartingPoint, shouldSeedEditor]
  );

  const discardDraft = useCallback(
    async (options?: DiscardDraftOptions) => {
      const hasEmptiedEditor = await discardBufferedDraft(options);
      if (hasEmptiedEditor) {
        setMode('view');
      }
    },
    [discardBufferedDraft, setMode]
  );

  const openDraft = useCallback(
    (content: string) => {
      const isStillOpen = replaceDraftContent(content);
      if (isStillOpen) {
        setEditorMode('edit');
        setSourceId(DRAFT_SOURCE_ID);
      }
    },
    [replaceDraftContent]
  );

  // The editor opens on the deployed sync config, or straight into editing when nothing is
  // deployed yet. It can only decide once both have loaded, hence an effect.
  /* eslint-disable @eslint-react/set-state-in-effect */
  useEffect(() => {
    if (!isReady || hasInitialisedRef.current) {
      return;
    }
    hasInitialisedRef.current = true;

    if (hasDeployed) {
      setEditorMode('view');
      setSourceId(DEPLOYED_SOURCE_ID);
      return;
    }

    setEditorMode('edit');
    setSourceId(DRAFT_SOURCE_ID);
    if (shouldSeedEditor) {
      seedEditorStartingPoint();
    }
  }, [hasDeployed, isReady, seedEditorStartingPoint, shouldSeedEditor]);
  /* eslint-enable @eslint-react/set-state-in-effect */

  return {
    isLoading,
    error,
    deployedContent: deployedContent ?? null,
    hasDeployed,
    isDeploymentInProgress: Boolean(syncConfigQuery.data?.deploying),
    draftContent: draftContent ?? null,
    hasDraft,
    hasChanges: sourcesState.hasChanges,
    displayContent: sourcesState.displayContent,
    format,
    versionLabel: sourcesState.versionLabel,
    sources: sourcesState.sources,
    selectedSource: sourcesState.selectedSource,
    sourceId,
    setSourceId,
    diffComparison,
    setDiffComparison,
    mode: editorMode,
    setMode,
    saveDraft: draftBuffer.saveDraft,
    flushDraft: draftBuffer.flushDraft,
    discardDraft,
    openDraft,
    isSaving: draftBuffer.isSaving,
    lastSavedAt: sourcesState.lastSavedAt,
    lastDeployedAt: sourcesState.lastDeployedAt
  };
}
