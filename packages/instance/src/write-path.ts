/**
 * @fileoverview The Write Path guide, its own entry because its connector viewer loads Monaco
 * @module @powersync-dashboard/instance/write-path
 *
 * Shows the Write Path diagram, the Write Backend and client SDK pickers, and the two steps that
 * follow from them, built from Docs Content in `@powersync/docs-content`.
 */

export { useWritePathSelection } from './write-path/useWritePathSelection';
export { WriteBackendSelector, type WriteBackendSelectorProps } from './write-path/WriteBackendSelector';
export { WritePathOverview } from './write-path/WritePathOverview';
export { WritePathSteps, type WritePathPrompt, type WritePathStepsProps } from './write-path/WritePathSteps';
export {
  CHOOSING_WRITE_BACKEND_DOCS_URL,
  WRITE_BACKEND_CONFIGS,
  WRITE_PATH_OVERVIEW_DOCS_URL,
  type WriteBackend
} from './write-path/write-backends';
