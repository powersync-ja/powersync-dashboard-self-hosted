/**
 * @fileoverview The Write Path guide, its own entry because its uploader viewer loads Monaco
 * @module @powersync-dashboard/instance/write-path
 *
 * Shows the Write Backend picker and the two steps that follow from it, built from Docs Content in
 * `@powersync/docs-content`.
 */

export { WriteSetup, type WriteSetupProps } from './write-path/WriteSetup';
export type { WritePathPrompt } from './write-path/WritePathSteps';
export { WRITE_PATH_OVERVIEW_DOCS_URL, type WriteBackend } from './write-path/write-backends';
