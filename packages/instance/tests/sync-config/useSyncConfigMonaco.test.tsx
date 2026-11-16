/**
 * Which instance's schema the Sync Config editor's SQL autocomplete offers. Monaco itself is
 * stood in for; the completion provider the hook registers is real.
 */

import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InstanceSchema } from '../../src/instance-data/InstanceData';
import type { SqlCompletionItemProvider } from '../../src/sync-config/editor/monaco/SqlCompletionItemProvider';
import { createInMemoryInstanceData, type InMemoryInstanceDataOptions } from '../../src/testing/InMemoryInstanceData';
import { renderHookWithInstanceData } from '../lib/render';

const monacoEditor = vi.hoisted(() => {
  const disposable = () => ({ dispose: () => undefined });
  const state: { completionProvider?: unknown; isLoaded: boolean } = { isLoaded: true };
  const monaco = {
    languages: {
      CompletionItemKind: {},
      CompletionItemInsertTextRule: {},
      registerCompletionItemProvider: (_language: string, provider: unknown) => {
        state.completionProvider = provider;
        return disposable();
      }
    },
    editor: {
      onDidCreateModel: disposable,
      onWillDisposeModel: disposable,
      onDidChangeModelLanguage: disposable,
      getModels: () => [],
      setModelMarkers: () => undefined
    }
  };
  return { state, monaco };
});

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  useMonaco: () => (monacoEditor.state.isLoaded ? monacoEditor.monaco : null)
}));

// The YAML schema needs Monaco's real language API; yaml-autocomplete.test.ts covers it.
vi.mock('../../src/sync-config/editor/monaco/monacoYaml', () => ({ configureSyncConfigYaml: vi.fn() }));

import { useSyncConfigMonaco } from '../../src/sync-config/editor/monaco/useSyncConfigMonaco';

const schemaWithTable = (table: string): InstanceSchema => ({
  connections: [
    {
      id: 'default',
      tag: 'default',
      schemas: [{ name: 'public', tables: [{ name: table, columns: [{ name: 'id', type: 'uuid', pg_type: 'uuid' }] }] }]
    }
  ],
  defaultSchema: 'public'
});

/** The tables the editor's SQL autocomplete offers right now. */
const offeredTables = () => {
  const provider = monacoEditor.state.completionProvider as SqlCompletionItemProvider | undefined;
  if (!provider) {
    throw new Error('No completion provider is registered');
  }
  const schema = provider.schemaProvider.getSchema();
  return schema.connections.flatMap((connection) =>
    connection.schemas.flatMap((schema) => schema.tables.map((table) => table.name))
  );
};

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const instanceWithTable = (instanceId: string, table: string, options: InMemoryInstanceDataOptions = {}) =>
  createInMemoryInstanceData({ instanceId, schema: schemaWithTable(table), ...options });

/** An instance whose schema never arrives. */
const instanceStillLoadingSchema = (instanceId: string) => {
  const instanceData = createInMemoryInstanceData({ instanceId });
  vi.spyOn(instanceData, 'getSchema').mockReturnValue(new Promise<InstanceSchema>(() => undefined));
  return instanceData;
};

describe('Sync Config editor schema autocomplete', () => {
  beforeEach(() => {
    monacoEditor.state.completionProvider = undefined;
    monacoEditor.state.isLoaded = true;
  });

  it('offers the instance’s own tables', async () => {
    renderHookWithInstanceData(() => useSyncConfigMonaco(), {
      instanceData: instanceWithTable('instance_1', 'invoices')
    });
    await waitFor(() => expect(offeredTables()).toContain('invoices'));
  });

  it('follows the selected instance when switching', async () => {
    const { setInstanceData } = renderHookWithInstanceData(() => useSyncConfigMonaco(), {
      instanceData: instanceWithTable('instance_1', 'invoices')
    });
    await settle();

    setInstanceData(instanceWithTable('instance_2', 'shipments'));

    await waitFor(() => expect(offeredTables()).toContain('shipments'));
    expect(offeredTables()).not.toContain('invoices');
  });

  it('never offers the previous instance’s tables while the next one’s schema loads', async () => {
    const { setInstanceData } = renderHookWithInstanceData(() => useSyncConfigMonaco(), {
      instanceData: instanceWithTable('instance_1', 'invoices')
    });
    await waitFor(() => expect(offeredTables()).toContain('invoices'));

    setInstanceData(instanceStillLoadingSchema('instance_3'));
    await settle();

    expect(offeredTables()).not.toContain('invoices');
  });

  it('offers a schema that loaded before the editor did', async () => {
    monacoEditor.state.isLoaded = false;
    const { rerender } = renderHookWithInstanceData(() => useSyncConfigMonaco(), {
      instanceData: instanceWithTable('instance_1', 'invoices')
    });
    await settle();

    monacoEditor.state.isLoaded = true;
    rerender();

    await waitFor(() => expect(offeredTables()).toContain('invoices'));
  });

  it.each([{ status: 'unknown' as const }, { status: 'unavailable' as const }])(
    'does not read the schema while it is $status',
    async (capability) => {
      const instanceData = instanceWithTable('instance_1', 'invoices', { capabilities: { schema: capability } });

      renderHookWithInstanceData(() => useSyncConfigMonaco(), { instanceData });
      await settle();

      expect(instanceData.schemaRequestCount).toBe(0);
      expect(offeredTables(), 'autocomplete falls back to the demo schema').not.toContain('invoices');
    }
  );
});
