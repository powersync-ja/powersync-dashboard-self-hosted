import * as MONACO from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';
import { SqlCompletionItemProvider } from '../../src/sync-config/editor/monaco/SqlCompletionItemProvider';
import { DEMO_SCHEMA } from '../../src/sync-config/editor/monaco/sql-schema.constants';
import type { ContextProvider } from '../../src/sync-config/editor/monaco/sql-context.types';
import { SYNC_CONFIG_MODEL_PATHS } from '../../src/sync-config/editor/monaco/sync-config-model';

function getLabel(suggestion: MONACO.languages.CompletionItem) {
  return typeof suggestion.label === 'string' ? suggestion.label : suggestion.label.label;
}

interface CompletionOptions {
  triggerCharacter?: string;
  modelPath?: string;
  schema?: ReturnType<ContextProvider['getSchema']>;
}

async function completeAtCursor(
  source: string,
  { triggerCharacter, modelPath = SYNC_CONFIG_MODEL_PATHS.editor, schema = DEMO_SCHEMA }: CompletionOptions = {}
) {
  const offset = source.indexOf('¦');
  expect(offset, 'Fixture must contain a cursor').toBeGreaterThanOrEqual(0);
  const model = MONACO.editor.createModel(source.replace('¦', ''), 'yaml', MONACO.Uri.parse(`file:///${modelPath}`));
  const contextProvider = {
    getSchema: vi.fn(() => schema),
    getFunctions: vi.fn(async () => [{ name: 'test_function' }]),
    getKeywords: vi.fn(async () => [{ name: 'select' }])
  } satisfies ContextProvider;
  const provider = new SqlCompletionItemProvider(contextProvider, MONACO);

  try {
    const result = await provider.provideCompletionItems(model, model.getPositionAt(offset), {
      triggerKind: triggerCharacter
        ? MONACO.languages.CompletionTriggerKind.TriggerCharacter
        : MONACO.languages.CompletionTriggerKind.Invoke,
      triggerCharacter
    });
    return { result, contextProvider };
  } finally {
    model.dispose();
  }
}

describe('SQL completions in sync config', () => {
  it.each([
    ['empty document', /* yaml */ `¦`],
    ['root keys', /* yaml */ `str¦`],
    [
      'stream names',
      /* yaml */ `
streams:
  query¦
`
    ],
    [
      'stream properties',
      /* yaml */ `
streams:
  example:
    ¦
`
    ],
    [
      'partial query key',
      /* yaml */ `
streams:
  example:
    que¦ry:
`
    ],
    [
      'boolean settings',
      /* yaml */ `
streams:
  example:
    auto_subscribe: ¦
`
    ],
    [
      'numeric settings',
      /* yaml */ `
streams:
  example:
    priority: ¦
`
    ],
    [
      'YAML comments',
      /* yaml */ `
streams:
  example:
    query: SELECT * FROM lists # ¦
`
    ],
    [
      'block scalar header',
      /* yaml */ `
streams:
  example:
    query: |¦
      SELECT * FROM lists
`
    ],
    [
      'sibling keys after a block scalar',
      /* yaml */ `
streams:
  example:
    query: |
      SELECT * FROM lists
    ¦
`
    ],
    [
      'schema settings after SQL',
      /* yaml */ `
streams:
  example:
    query: SELECT * FROM lists
config:
  edition: ¦
`
    ],
    [
      'unrelated fields named query',
      /* yaml */ `
config:
  query: ¦
`
    ],
    [
      'empty query-list container',
      /* yaml */ `
streams:
  example:
    queries:
      ¦
`
    ]
  ])('leaves %s to YAML schema completion', async (_name, source) => {
    const { result, contextProvider } = await completeAtCursor(source);
    expect(result.suggestions).toEqual([]);
    expect(contextProvider.getSchema).not.toHaveBeenCalled();
    expect(contextProvider.getFunctions).not.toHaveBeenCalled();
    expect(contextProvider.getKeywords).not.toHaveBeenCalled();
  });

  it('suggests no SQL in YAML editors outside the sync config', async () => {
    const { result, contextProvider } = await completeAtCursor(
      /* yaml */ `
streams:
  example:
    query: ¦
`,
      { modelPath: 'other.yaml' }
    );
    expect(result.suggestions).toEqual([]);
    expect(contextProvider.getSchema).not.toHaveBeenCalled();
  });

  it.each(Object.values(SYNC_CONFIG_MODEL_PATHS))('suggests SQL in %s', async (modelPath) => {
    const { result } = await completeAtCursor(
      /* yaml */ `
streams:
  example:
    query: ¦
`,
      { modelPath }
    );
    expect(result.suggestions.length).toBeGreaterThan(0);
  });

  it.each([
    [
      'empty inline query',
      /* yaml */ `
streams:
  example:
    query: ¦
`
    ],
    [
      'plain query',
      /* yaml */ `
streams:
  example:
    query: SELECT ¦ FROM lists
`
    ],
    [
      'quoted query',
      /* yaml */ `
streams:
  example:
    query: "SELECT ¦ FROM lists"
`
    ],
    [
      'unfinished quoted query',
      /* yaml */ `
streams:
  example:
    query: "SELECT ¦
`
    ],
    [
      'literal block query',
      /* yaml */ `
streams:
  example:
    query: |
      SELECT ¦
      FROM lists
`
    ],
    [
      'empty block query',
      /* yaml */ `
streams:
  example:
    query: |
      ¦
`
    ],
    [
      'folded block query',
      /* yaml */ `
streams:
  example:
    query: >-
      SELECT ¦
`
    ],
    [
      'empty query-list entry',
      /* yaml */ `
streams:
  example:
    queries:
      - ¦
`
    ],
    [
      'query-list block scalar',
      /* yaml */ `
streams:
  example:
    queries:
      - |
        SELECT ¦
`
    ],
    [
      'global common-table expression',
      /* yaml */ `
with:
  visible_lists: SELECT ¦
`
    ],
    [
      'stream common-table expression',
      /* yaml */ `
streams:
  example:
    with:
      visible_lists: SELECT ¦
`
    ],
    [
      'legacy parameter query',
      /* yaml */ `
bucket_definitions:
  example:
    parameters: SELECT ¦
`
    ],
    [
      'legacy data query',
      /* yaml */ `
bucket_definitions:
  example:
    data:
      - SELECT ¦
`
    ],
    [
      'legacy parameter-list query',
      /* yaml */ `
bucket_definitions:
  example:
    parameters:
      - SELECT ¦
`
    ],
    [
      'event payload query',
      /* yaml */ `
event_definitions:
  example:
    payloads:
      - SELECT ¦
`
    ]
  ])('suggests SQL inside an %s', async (_name, source) => {
    const { result } = await completeAtCursor(source);
    expect(result.suggestions.map(getLabel)).toEqual(expect.arrayContaining(['select', 'test_function()', 'lists']));
  });

  it('preserves column suggestions triggered by a dot inside SQL', async () => {
    const { result } = await completeAtCursor(
      /* yaml */ `
streams:
  example:
    query: |
      SELECT lists.¦ FROM lists
`,
      { triggerCharacter: '.' }
    );
    expect(result.suggestions.map(getLabel)).toContain('id');
    expect(result.suggestions.find((suggestion) => getLabel(suggestion) === 'id')).toMatchObject({
      label: { label: 'id', description: 'Column · uuid' },
      kind: MONACO.languages.CompletionItemKind.Field
    });
  });

  it('orders SQL suggestion categories and displays their names without changing inserted SQL', async () => {
    // A second, tagged connection makes connection suggestions appear.
    const schemaWithTaggedConnection = {
      ...DEMO_SCHEMA,
      connections: [...DEMO_SCHEMA.connections, { id: 'secondary', tag: 'secondary', schemas: [] }]
    };
    const { result } = await completeAtCursor(
      /* yaml */ `
streams:
  example:
    query: ¦
`,
      { schema: schemaWithTaggedConnection }
    );
    // With no typed prefix every suggestion scores equally, so Monaco orders them by sortText alone.
    const sorted = [...result.suggestions].sort((a, b) => (a.sortText ?? '').localeCompare(b.sortText ?? ''));
    const categories = sorted.map((suggestion) => {
      if (typeof suggestion.label === 'string') {
        throw new Error('SQL suggestions must include a category label');
      }
      return suggestion.label.description?.split(' · ')[0];
    });
    expect([...new Set(categories)]).toEqual(['Table', 'Column', 'Keyword', 'Function', 'Schema', 'Connection']);
    expect(result.suggestions.find((suggestion) => getLabel(suggestion) === 'test_function()')).toMatchObject({
      label: { label: 'test_function()', description: 'Function' },
      insertText: 'test_function($0)',
      insertTextRules: MONACO.languages.CompletionItemInsertTextRule.InsertAsSnippet
    });
    expect(result.suggestions.find((suggestion) => getLabel(suggestion) === 'lists')).toMatchObject({
      label: { label: 'lists', description: 'Table · public.lists' },
      insertText: 'lists'
    });
  });

  it('keeps shared columns deduplicated with their table documentation', async () => {
    const { result } = await completeAtCursor(/* yaml */ `
streams:
  example:
    query: ¦
`);
    const columns = result.suggestions.filter((suggestion) => getLabel(suggestion) === 'id');
    expect(columns).toHaveLength(1);
    expect(columns[0]).toMatchObject({
      label: { label: 'id', description: 'Column · uuid' },
      detail: 'uuid',
      documentation: 'lists, todos',
      insertText: 'id'
    });
  });
});
