/**
 * @fileoverview The Sync Config editor, its own entry because it loads Monaco
 * @module @powersync-dashboard/instance/sync-config-editor
 */

export { useSyncConfigEditor, type SyncConfigEditor } from './sync-config/editor/useSyncConfigEditor';
export { SyncConfigEditorPanel } from './sync-config/editor/SyncConfigEditorPanel';
export { SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS } from './sync-config/editor/useSyncConfigDraftBuffer';
