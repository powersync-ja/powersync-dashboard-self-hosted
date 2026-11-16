/**
 * @fileoverview Derives what the editor shows and compares from the deployed config and the draft
 * @module sync-config/editor/sync-config-sources
 */

import type { DiagnosticsSummary } from '../../diagnostics/diagnostics.types';
import type { DeployedSyncConfig, SyncConfigDraft, SyncConfigFormat } from '../../instance-data/InstanceData';
import { detectSyncConfigFormat } from '../data/sync-config-format';
import { SyncConfigState } from '../sync-config-state';
import { SYNC_STREAMS_TEMPLATE } from '../sync-config-template';
import { syncConfigTerm } from '../terminology';
import type { AvailableSources, EditorMode, SourceId, SyncConfigSource } from './sync-config-editor.types';

export const DRAFT_SOURCE_ID: SourceId = 'draft';
export const DEPLOYED_SOURCE_ID: SourceId = 'deployed';

export interface SyncConfigSourcesOptions {
  syncConfig: DeployedSyncConfig | undefined;
  syncConfigFormat: SyncConfigFormat;
  /** The persisted draft: `null` when there is none, `undefined` while it loads */
  draft: SyncConfigDraft | null | undefined;
  /** Whether the buffer holds user-authored edits not yet confirmed as persisted */
  hasLocalDraftEdits: boolean;
  localDraftContent: string | null;
  diagnostics: DiagnosticsSummary | undefined;
  mode: EditorMode;
  sourceId: SourceId;
  /** Whether the app is deploying from this editor right now */
  isDeploying: boolean;
}

export interface SyncConfigSourcesState {
  /** The most recently deployed content: deploying if a deployment is in progress, otherwise active */
  deployedContent: string | undefined;
  hasDeployed: boolean;
  sources: AvailableSources;
  selectedSource: SyncConfigSource | null;
  displayContent: string;
  versionLabel: string;
  lastSavedAt: Date | null;
  lastDeployedAt: Date | null;
  hasChanges: boolean;
}

/** Edit shows the draft as typed, view the selected source, and diff starts from what is deployed. */
const resolveDisplayContent = (
  mode: EditorMode,
  {
    localDraftContent,
    draftContent,
    selectedSource,
    deployedContent
  }: {
    localDraftContent: string | null;
    draftContent: string | undefined;
    selectedSource: SyncConfigSource | null;
    deployedContent: string | undefined;
  }
): string => {
  if (mode === 'edit') {
    return localDraftContent ?? draftContent ?? '';
  }
  if (mode === 'view') {
    return selectedSource?.content ?? '';
  }
  return deployedContent ?? '';
};

const resolveDeployedStatus = (
  diagnostics: DiagnosticsSummary | undefined,
  isDeploying: boolean
): SyncConfigState | undefined => {
  if (isDeploying) {
    return undefined;
  }
  if (diagnostics?.deploying) {
    return diagnostics.deploying.hasErrors ? SyncConfigState.ERROR : SyncConfigState.PROCESSING;
  }
  if (diagnostics?.active) {
    if (!diagnostics.active.hasErrors) {
      return SyncConfigState.ACTIVE;
    }
    return diagnostics.active.allWarnings ? SyncConfigState.WARNING : SyncConfigState.ERROR;
  }
  return undefined;
};

export function getSyncConfigSources({
  syncConfig,
  syncConfigFormat,
  draft,
  hasLocalDraftEdits,
  localDraftContent,
  diagnostics,
  mode,
  sourceId,
  isDeploying
}: SyncConfigSourcesOptions): SyncConfigSourcesState {
  const deployedVersion = syncConfig?.deploying ?? syncConfig?.active;
  const deployedContent = deployedVersion?.content.trim() ? deployedVersion.content : undefined;
  const hasDeployed = deployedContent !== undefined;
  const draftContent = draft?.content;
  const hasDraft = draft != null;
  const lastDeployedAt = (hasDeployed && !syncConfig?.deploying && syncConfig?.active?.deployedAt) || null;

  // "Changes" means user-authored work at risk of being forgotten: a persisted draft differing
  // from deployed, or unsaved local edits. Seeded editor content is not a change, and neither is a
  // legacy draft that is byte-for-byte the template on an instance with nothing deployed — earlier
  // versions persisted the template on page visit, and those phantom drafts must not warn forever.
  const isPristineTemplateDraft = !hasDeployed && (draftContent ?? '') === SYNC_STREAMS_TEMPLATE;
  const hasPersistedChanges = hasDraft && !isPristineTemplateDraft && (draftContent ?? '') !== (deployedContent ?? '');
  const hasUnsavedEdits = hasLocalDraftEdits && (localDraftContent ?? '') !== (deployedContent ?? '');
  const hasChanges = hasPersistedChanges || hasUnsavedEdits;

  const sourceArray: SyncConfigSource[] = [];
  const byId: Record<SourceId, SyncConfigSource> = {};
  let draftSource: SyncConfigSource | null = null;
  let deployedSource: SyncConfigSource | null = null;

  if (deployedContent !== undefined) {
    const term = syncConfigTerm(syncConfigFormat);
    const version = diagnostics?.deploying?.version || diagnostics?.active?.version || '';
    const versionHash = diagnostics?.deploying?.versionHash || diagnostics?.active?.versionHash || '';
    // The hash only comes from the slot name, so a version resolved from `version_label` alone
    // must not render an empty pair of brackets.
    const versionSuffix = version ? ` version ${version}${versionHash ? ` (${versionHash})` : ''}` : '';

    deployedSource = {
      id: DEPLOYED_SOURCE_ID,
      type: 'deployed',
      label: isDeploying ? `Deploying ${term}` : `Deployed ${term}${versionSuffix}`,
      content: deployedContent,
      timestamp: deployedVersion?.deployedAt,
      metadata: {
        type: 'deployed',
        version,
        versionHash,
        status: resolveDeployedStatus(diagnostics, isDeploying)
      }
    };
    sourceArray.push(deployedSource);
    byId[DEPLOYED_SOURCE_ID] = deployedSource;
  }

  if (draft) {
    const draftFormat = detectSyncConfigFormat(draft.content);
    draftSource = {
      id: DRAFT_SOURCE_ID,
      type: 'draft',
      label: `Draft ${syncConfigTerm(draftFormat)}`,
      content: draft.content,
      timestamp: draft.savedAt,
      metadata: { type: 'draft' }
    };
    sourceArray.unshift(draftSource);
    byId[DRAFT_SOURCE_ID] = draftSource;
  }

  const sources: AvailableSources = {
    sources: sourceArray,
    byId,
    draft: draftSource,
    deployed: deployedSource
  };
  const selectedSource = sources.byId[sourceId] ?? sources.deployed ?? null;
  const displayContent = resolveDisplayContent(mode, {
    localDraftContent,
    draftContent,
    selectedSource,
    deployedContent
  });

  return {
    deployedContent,
    hasDeployed,
    sources,
    selectedSource,
    displayContent,
    versionLabel: selectedSource?.label || '',
    lastSavedAt: draft?.savedAt ?? null,
    lastDeployedAt,
    hasChanges
  };
}
