/**
 * @fileoverview The sources the Sync Config editor shows and compares
 * @module sync-config/editor/sync-config-editor.types
 */

import type { SyncConfigState } from '../sync-config-state';

/**
 * The operational mode of the editor.
 * - view: read-only display of the deployed sync config
 * - edit: the Sync Config Draft, saved as it is typed
 * - diff: the deployed sync config compared with the draft
 */
export type EditorMode = 'view' | 'edit' | 'diff';

/**
 * Identifies a source. Today `'draft'` (the single draft) or `'deployed'` (the latest deployed
 * sync config); later versions may address a specific draft or deployed version.
 */
export type SourceId = string;

export interface DraftMetadata {
  type: 'draft';
}

export interface DeployedMetadata {
  type: 'deployed';
  /** Version identifier (e.g. "6"), empty when unknown */
  version: string;
  /** Short hash (e.g. "03da"), empty when unknown */
  versionHash: string;
  status?: SyncConfigState;
}

export type SyncConfigSourceMetadata = DraftMetadata | DeployedMetadata;

/** Sync config content the editor can show or compare: the draft or a deployed version. */
export interface SyncConfigSource {
  id: SourceId;
  type: 'draft' | 'deployed';
  /** Human-readable label for the editor's header */
  label: string;
  /** The YAML content */
  content: string;
  /** When the draft was saved or the version deployed, where known */
  timestamp?: Date;
  metadata?: SyncConfigSourceMetadata;
}

/** Which sources Diff mode compares. */
export interface DiffComparison {
  /** The left side */
  original: SourceId;
  /** The right side */
  modified: SourceId;
}

/** All sources available to view or compare. */
export interface AvailableSources {
  /** All sources, the draft first */
  sources: SyncConfigSource[];
  byId: Record<SourceId, SyncConfigSource>;
  draft: SyncConfigSource | null;
  deployed: SyncConfigSource | null;
}
