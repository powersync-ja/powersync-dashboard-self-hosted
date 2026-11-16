/**
 * @fileoverview Monaco editors, set up before any of them can mount
 * @module @powersync-dashboard/ui/monaco
 *
 * Its own entry rather than part of the package root, so Monaco only loads in the chunks that
 * render an editor.
 */

// First, so Monaco is set up before the editors can load it.
export { monaco, registerMonacoWorker } from './setupMonaco';
export { useMonaco, type Monaco } from '@monaco-editor/react';
export * from './MonacoEditor';
export * from './MonacoDiffEditor';
export * from './MonacoCodeViewer';
