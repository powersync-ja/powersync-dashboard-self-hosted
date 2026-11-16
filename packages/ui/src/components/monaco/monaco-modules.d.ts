// Monaco modules setupMonaco.ts imports that `monaco-editor` ships without types. Referenced from
// setupMonaco.ts, so every app that type-checks this package's source sees them too.

declare module 'monaco-editor/esm/vs/common/workers.js' {
  export { createWebWorker } from 'monaco-editor';
}
