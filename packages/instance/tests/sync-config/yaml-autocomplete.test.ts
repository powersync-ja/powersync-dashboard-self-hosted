import { Script, createContext } from 'node:vm';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { monaco } from '@powersync-dashboard/ui/monaco';
import type * as MONACO from 'monaco-editor';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SYNC_CONFIG_MODEL_PATHS } from '../../src/sync-config/editor/monaco/sync-config-model';

const PACKAGE_ROOT = resolve(__dirname, '../..');
const WORKER_ENTRY = resolve(PACKAGE_ROOT, 'src/sync-config/editor/monaco/yaml.worker.ts');

let workerScript: Script;
let completionProvider: MONACO.languages.CompletionItemProvider;
let hoverProvider: MONACO.languages.HoverProvider;
let formattingProvider: MONACO.languages.DocumentFormattingEditProvider;
let yamlService: { dispose(): void } | undefined;
let modelCount = 0;

/**
 * Runs the bundled language worker without a browser, preserving Monaco's
 * initialization messages and RPC protocol across separate global contexts.
 */
class InProcessWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onmessageerror = null;

  private context = createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    URL,
    TextEncoder,
    TextDecoder,
    performance,
    structuredClone,
    queueMicrotask,
    navigator: { userAgent: 'Mozilla/5.0', language: 'en', platform: 'Linux' },
    importScripts() {},
    addEventListener() {},
    removeEventListener() {},
    postMessage: (data: unknown) => {
      queueMicrotask(() => this.onmessage?.({ data: structuredClone(data) }));
    }
  });

  constructor() {
    this.context.self = this.context;
    workerScript.runInContext(this.context);
  }

  postMessage(data: unknown) {
    const message = structuredClone(data);
    queueMicrotask(() => this.context.onmessage({ data: message }));
  }

  addEventListener() {}

  removeEventListener() {}

  terminate() {}
}

// Only replace the browser transport; use the real bundled YAML worker and the
// dashboards' Monaco, so worker API incompatibilities still fail these tests.
vi.mock('../../src/sync-config/editor/monaco/yaml.worker?worker', () => ({ default: InProcessWorker }));
// jsdom has no Worker, which Monaco's worker client checks the worker against.
vi.stubGlobal('Worker', InProcessWorker);

async function withModel<T>(source: string, filename: string, run: (model: MONACO.editor.ITextModel) => Promise<T>) {
  // The worker caches models by URI and version, and a recreated model restarts at
  // version 1, so each model gets its own directory to avoid reading stale content.
  modelCount++;
  const model = monaco.editor.createModel(source, 'yaml', monaco.Uri.parse(`file:///${modelCount}/${filename}`));
  try {
    return await run(model);
  } finally {
    model.dispose();
  }
}

async function suggestAt(source: string, position: MONACO.Position, filename: string = SYNC_CONFIG_MODEL_PATHS.editor) {
  return withModel(source, filename, async (model) => {
    const cancellation = new monaco.CancellationTokenSource();
    try {
      const completions = await completionProvider.provideCompletionItems(
        model,
        position,
        { triggerKind: monaco.languages.CompletionTriggerKind.Invoke },
        cancellation.token
      );
      return completions?.suggestions.map((suggestion) => suggestion.label) ?? [];
    } finally {
      cancellation.dispose();
    }
  });
}

describe('YAML schema autocomplete', () => {
  beforeAll(async () => {
    // Build outside jsdom: esbuild requires Node's native typed-array realm.
    const workerSource = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `
          import { build } from 'vite';
          const RESULT = await build({
            configFile: false,
            logLevel: 'silent',
            build: {
              write: false,
              minify: false,
              lib: {
                entry: process.argv[1],
                name: 'YamlWorker',
                formats: ['iife']
              }
            }
          });
          const OUTPUT = Array.isArray(RESULT) ? RESULT[0] : RESULT;
          process.stdout.write(OUTPUT.output.find((chunk) => chunk.type === 'chunk').code);
        `,
        WORKER_ENTRY
      ],
      // Resolve vite from this package, wherever vitest was started.
      { cwd: PACKAGE_ROOT, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    );
    workerScript = new Script(workerSource);

    const completionRegistration = vi.spyOn(monaco.languages, 'registerCompletionItemProvider');
    const hoverRegistration = vi.spyOn(monaco.languages, 'registerHoverProvider');
    const formattingRegistration = vi.spyOn(monaco.languages, 'registerDocumentFormattingEditProvider');
    const { configureSyncConfigYaml } = await import('../../src/sync-config/editor/monaco/monacoYaml');
    yamlService = configureSyncConfigYaml(monaco);

    const registeredCompletion = completionRegistration.mock.calls.find(([language]) => language === 'yaml')?.[1];
    const registeredHover = hoverRegistration.mock.calls.find(([language]) => language === 'yaml')?.[1];
    const registeredFormatting = formattingRegistration.mock.calls.find(([language]) => language === 'yaml')?.[1];
    if (!registeredCompletion || !registeredHover || !registeredFormatting) {
      throw new Error('YAML completion, hover and formatting providers were not registered');
    }
    completionProvider = registeredCompletion;
    hoverProvider = registeredHover;
    formattingProvider = registeredFormatting;
    completionRegistration.mockRestore();
    hoverRegistration.mockRestore();
    formattingRegistration.mockRestore();
  }, 30_000);

  afterAll(() => {
    yamlService?.dispose();
  });

  it.each(Object.values(SYNC_CONFIG_MODEL_PATHS))(
    'suggests stream properties in %s through the language worker',
    async (filename) => {
      const labels = await suggestAt(
        /* yaml */ `
streams:
  example:

`,
        new monaco.Position(4, 5),
        filename
      );

      expect(labels).toEqual(expect.arrayContaining(['query', 'queries', 'auto_subscribe', 'priority']));
    }
  );

  it('suggests config keys inside the config section', async () => {
    const labels = await suggestAt(
      /* yaml */ `
config:

`,
      new monaco.Position(3, 3)
    );

    expect(labels).toEqual(expect.arrayContaining(['edition', 'storage_version', 'timestamps_iso8601']));
  });

  it('applies the schema only to sync config models', async () => {
    const source = '\nconfig:\n  \n';
    const syncConfigLabels = await suggestAt(source, new monaco.Position(3, 3));
    const otherLabels = await suggestAt(source, new monaco.Position(3, 3), 'other.yaml');

    expect(syncConfigLabels).toContain('edition');
    expect(otherLabels).not.toContain('edition');
  });

  it('shows schema descriptions on hover', async () => {
    const hover = await withModel(
      /* yaml */ `
config:
  storage_version: 2
`,
      SYNC_CONFIG_MODEL_PATHS.editor,
      (model) =>
        Promise.resolve(
          hoverProvider.provideHover(model, new monaco.Position(3, 5), new monaco.CancellationTokenSource().token)
        )
    );

    const contents = hover?.contents.map((content) => content.value).join('\n');
    expect(contents).toContain('Storage version used by the storage database.');
  });

  it('formats YAML layout without changing SQL', async () => {
    const formatted = await withModel(
      [
        'streams:',
        '   lists:',
        '      query: |',
        '        SELECT * FROM lists',
        '          WHERE owner_id = auth.user_id()',
        '      auto_subscribe:   true',
        ''
      ].join('\n'),
      SYNC_CONFIG_MODEL_PATHS.editor,
      async (model) => {
        const edits = await formattingProvider.provideDocumentFormattingEdits(
          model,
          { tabSize: 2, insertSpaces: true },
          new monaco.CancellationTokenSource().token
        );
        model.applyEdits(edits ?? []);
        return model.getValue();
      }
    );

    expect(formatted).toBe(
      [
        'streams:',
        '  lists:',
        '    query: |',
        '      SELECT * FROM lists',
        '        WHERE owner_id = auth.user_id()',
        '    auto_subscribe: true',
        ''
      ].join('\n')
    );
  });
});
