/**
 * Sync config diagnostics for source-specific options, checked against the selected instance's
 * connection types. Uses the real Monaco editor.
 */

import * as MONACO from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';
import type { InstanceSourceConnection } from '../../src/instance-data/InstanceData';
import { toSourceConnectionMap } from '../../src/sync-config/editor/monaco/source-connections';
import { SyncConfigContextProvider } from '../../src/sync-config/editor/monaco/SyncConfigContextProvider';
import { SyncConfigDiagnosticsAdapter } from '../../src/sync-config/editor/monaco/SyncConfigDiagnosticsAdapter';
import { SYNC_CONFIG_MODEL_PATHS } from '../../src/sync-config/editor/monaco/sync-config-model';
import { useSyncConfigMonaco } from '../../src/sync-config/editor/monaco/useSyncConfigMonaco';
import { createInMemoryInstanceData } from '../../src/testing/InMemoryInstanceData';
import { renderHookWithInstanceData } from '../lib/render';

vi.mock('@powersync-dashboard/ui/monaco', async () => {
  const monaco = await import('monaco-editor');
  return { useMonaco: () => monaco };
});

// The YAML language service runs in a web worker, which jsdom cannot start.
vi.mock('../../src/sync-config/editor/monaco/monacoYaml', () => ({ configureSyncConfigYaml: vi.fn() }));

const MONGODB_FILTER_CONFIG = /* yaml */ `
config:
  edition: 3
  source_table_options:
    todos:
      mongodb_filter_expression:
        $eq: ["$$doc.archived", false]
streams:
  todos:
    with:
      unused: SELECT id FROM lists
    query: SELECT * FROM todos
`;
// The unused common table expression always warns, which shows validation ran.
const CONTROL_WARNING = "This common table expression isn't referenced.";
const MISSING_CONNECTIONS_WARNING = 'without connection type information';
const NON_MONGODB_ERROR = 'only supported by MongoDB sources';

const readMessages = (model: MONACO.editor.ITextModel) =>
  MONACO.editor.getModelMarkers({ resource: model.uri }).map((marker) => marker.message);

const createSyncConfigModel = () =>
  MONACO.editor.createModel(
    MONGODB_FILTER_CONFIG,
    'yaml',
    MONACO.Uri.parse(`file:///${SYNC_CONFIG_MODEL_PATHS.editor}`)
  );

async function withSyncConfigEditor<T>(
  contextProvider: SyncConfigContextProvider,
  run: (model: MONACO.editor.ITextModel) => Promise<T>
) {
  const adapter = new SyncConfigDiagnosticsAdapter(contextProvider, MONACO);
  const model = createSyncConfigModel();

  try {
    return await run(model);
  } finally {
    model.dispose();
    adapter.dispose();
  }
}

async function validate(connections: readonly InstanceSourceConnection[] | undefined) {
  const contextProvider = new SyncConfigContextProvider();
  contextProvider.setConnections(toSourceConnectionMap(connections));

  return withSyncConfigEditor(contextProvider, (model) =>
    vi.waitFor(() => {
      const messages = readMessages(model);
      expect(messages, 'Diagnostics should have run').toContain(CONTROL_WARNING);
      return messages;
    })
  );
}

describe('sync config diagnostics for MongoDB filter expressions', () => {
  it('warns that the filter cannot be checked without connection types', async () => {
    expect(await validate(undefined)).toEqual(
      expect.arrayContaining([expect.stringContaining(MISSING_CONNECTIONS_WARNING)])
    );
  });

  it('treats an instance without connections as having no connection types', async () => {
    const messages = await validate([]);

    expect(messages).toEqual(expect.arrayContaining([expect.stringContaining(MISSING_CONNECTIONS_WARNING)]));
    expect(messages.filter((message) => message.includes('Unknown source connection'))).toEqual([]);
  });

  it('accepts the filter on an untagged MongoDB connection', async () => {
    const messages = await validate([{ type: 'mongodb' }]);
    expect(messages.filter((message) => message.includes('MongoDB'))).toEqual([]);
  });

  it('rejects the filter on a non-MongoDB connection', async () => {
    expect(await validate([{ type: 'postgresql' }])).toEqual(
      expect.arrayContaining([expect.stringContaining(NON_MONGODB_ERROR)])
    );
  });

  it('revalidates when the connection types arrive after the editor', async () => {
    const contextProvider = new SyncConfigContextProvider();

    await withSyncConfigEditor(contextProvider, async (model) => {
      contextProvider.setConnections(toSourceConnectionMap([{ type: 'postgresql' }]));

      await vi.waitFor(() => {
        expect(readMessages(model)).toEqual(expect.arrayContaining([expect.stringContaining(NON_MONGODB_ERROR)]));
      });
    });
  });

  it('stops using connection types once they are cleared', async () => {
    const contextProvider = new SyncConfigContextProvider();
    contextProvider.setConnections(toSourceConnectionMap([{ type: 'postgresql' }]));

    await withSyncConfigEditor(contextProvider, async (model) => {
      await vi.waitFor(() => {
        expect(readMessages(model)).toEqual(expect.arrayContaining([expect.stringContaining(NON_MONGODB_ERROR)]));
      });

      contextProvider.setConnections(undefined);

      await vi.waitFor(() => {
        const messages = readMessages(model);
        expect(messages).toEqual(expect.arrayContaining([expect.stringContaining(MISSING_CONNECTIONS_WARNING)]));
        expect(messages.filter((message) => message.includes(NON_MONGODB_ERROR))).toEqual([]);
      });
    });
  });
});

describe('useSyncConfigMonaco', () => {
  it('drops the previous instance connection types when the new instance has none', async () => {
    const { setInstanceData, unmount } = renderHookWithInstanceData(() => useSyncConfigMonaco(), {
      instanceData: createInMemoryInstanceData({
        instanceId: 'instance_1',
        sourceConnections: [{ type: 'postgresql' }]
      })
    });
    const model = createSyncConfigModel();

    try {
      await vi.waitFor(() => {
        expect(readMessages(model)).toEqual(expect.arrayContaining([expect.stringContaining(NON_MONGODB_ERROR)]));
      });

      setInstanceData(createInMemoryInstanceData({ instanceId: 'instance_2' }));

      await vi.waitFor(() => {
        const messages = readMessages(model);
        expect(messages).toEqual(expect.arrayContaining([expect.stringContaining(MISSING_CONNECTIONS_WARNING)]));
        expect(messages.filter((message) => message.includes(NON_MONGODB_ERROR))).toEqual([]);
      });
    } finally {
      model.dispose();
      unmount();
    }
  });
});
