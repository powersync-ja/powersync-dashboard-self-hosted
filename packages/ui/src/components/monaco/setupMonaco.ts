/**
 * @fileoverview Loads Monaco from the dashboard's own bundle and routes its workers
 * @module components/monaco/setupMonaco
 *
 * `@monaco-editor/react` fetches Monaco from a public CDN unless told otherwise. The dashboards
 * bundle it instead: the Self-hosted Dashboard makes no outbound requests, and language services
 * such as the Sync Config's YAML schema must register on the same Monaco the editors use.
 *
 * Only what the editors use is bundled: the editor with all its features, the JSON language service
 * for the JSON editors' schema validation, and the grammars of the Sync Config YAML and the Client
 * SDK snippets. `monaco-editor`'s main entry would also bundle the TypeScript, CSS and HTML language
 * services with their workers, and every other grammar, which nothing here uses and which the
 * production build can't fit in the memory CI gives it.
 *
 * `@powersync-dashboard/ui/monaco` runs this before exporting the editors, so no editor mounts
 * before Monaco is set up, and Monaco only loads in the chunks that render an editor.
 */

// A reference, not an import, so apps type-checking this source pick up the declarations too.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./monaco-modules.d.ts" />
import { loader } from '@monaco-editor/react';
import 'monaco-editor/esm/vs/editor/editor.all.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneCommandsQuickAccess.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneGotoLineQuickAccess.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneGotoSymbolQuickAccess.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/quickAccess/standaloneHelpQuickAccess.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/referenceSearch/standaloneReferenceSearch.js';
import 'monaco-editor/esm/vs/editor/standalone/browser/toggleHighContrast/toggleHighContrast.js';
import 'monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/dart/dart.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/csharp/csharp.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/kotlin/kotlin.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution.js';
import 'monaco-editor/esm/vs/basic-languages/swift/swift.contribution.js';
import * as json from 'monaco-editor/esm/vs/language/json/monaco.contribution.js';
import * as api from 'monaco-editor/esm/vs/editor/editor.api.js';
import { createWebWorker } from 'monaco-editor/esm/vs/common/workers.js';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';

// The main entry attaches the language services to `languages`; this does the same for JSON.
Object.assign(api.languages, { json });

/**
 * The bundled Monaco: the editor API plus the JSON language service and the top-level
 * `createWebWorker`, as the main entry exports them.
 */
export const monaco = { ...api, json, createWebWorker };

type WorkerFactory = () => Worker;

const workerFactories = new Map<string, WorkerFactory>([['json', () => new JsonWorker()]]);

/**
 * Serves a language service's worker for its label. Labels without one get the editor worker.
 * Register before the language service first asks for its worker.
 */
export const registerMonacoWorker = (label: string, createWorker: WorkerFactory) => {
  workerFactories.set(label, createWorker);
};

globalThis.MonacoEnvironment = {
  getWorker(_workerId, label) {
    const createWorker = workerFactories.get(label);
    return createWorker ? createWorker() : new EditorWorker();
  }
};

loader.config({ monaco });
