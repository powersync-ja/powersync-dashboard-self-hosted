/**
 * @fileoverview Copy and timing shared by the Sync Config editor's controls
 * @module sync-config/editor/sync-config-editor.constants
 */

import type { SyncConfigFormat } from '../../instance-data/InstanceData';
import type { ValidationResult } from '../validation/sync-config-validation';
import type { EditorMode } from './sync-config-editor.types';

export const SYNC_STREAMS_DOCS_URL = 'https://docs.powersync.com/sync/streams/overview';
export const SYNC_RULES_DOCS_URL = 'https://docs.powersync.com/usage/sync-rules';

/** The documentation for the instance's sync config format. */
export const syncConfigDocsUrl = (format: SyncConfigFormat) =>
  format === 'sync-rules' ? SYNC_RULES_DOCS_URL : SYNC_STREAMS_DOCS_URL;

export const SYNC_CONFIG_EDITOR_MODE_LABELS: Record<EditorMode, string> = {
  view: 'View deployed',
  edit: 'Edit',
  diff: 'View diff'
};

export const SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS = 300;

export const MIGRATION_FAILED: ValidationResult['errors'] = [
  { level: 'fatal', message: 'Sync Rules migration failed. Please try again later.' }
];

export const MIGRATION_SUCCEEDED =
  'Sync Streams draft created successfully. Validate and deploy for changes to take effect.';
export const MIGRATION_INCOMPLETE = 'Migration could not complete. Review the validation panel for details.';
