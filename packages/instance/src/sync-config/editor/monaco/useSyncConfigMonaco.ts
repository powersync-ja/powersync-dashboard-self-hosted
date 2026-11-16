/**
 * @fileoverview YAML schema, SQL autocomplete and diagnostics for sync config YAML in Monaco
 * @module sync-config/editor/monaco/useSyncConfigMonaco
 */

import { useMonaco } from '@powersync-dashboard/ui/monaco';
import { useEffect, useState } from 'react';
import { useInstanceData } from '../../../instance-data/InstanceDataProvider';
import { useInstanceSchemaQuery } from '../../data/schema-query';
import { configureSyncConfigYaml } from './monacoYaml';
import { toSourceConnectionMap } from './source-connections';
import { SqlCompletionItemProvider } from './SqlCompletionItemProvider';
import { SyncConfigContextProvider } from './SyncConfigContextProvider';
import { SyncConfigDiagnosticsAdapter } from './SyncConfigDiagnosticsAdapter';
import { SyncConfigSchemaProvider } from './SyncConfigSchemaProvider';

/**
 * Registers the YAML schema, and SQL autocomplete and diagnostics against the selected instance's
 * schema and connection types. All of them only apply to models at the sync config editor paths.
 */
export const useSyncConfigMonaco = () => {
  const { data: schema } = useInstanceSchemaQuery();
  const { sourceConnections } = useInstanceData();

  // Created once, so a schema or connections that load before Monaco are kept.
  const [contextProvider] = useState(() => new SyncConfigContextProvider());

  const monaco = useMonaco();

  useEffect(() => {
    if (monaco) {
      configureSyncConfigYaml(monaco);

      const diagnosticsAdapter = new SyncConfigDiagnosticsAdapter(contextProvider, monaco);

      const completionProvider = monaco.languages.registerCompletionItemProvider(
        'yaml',
        new SqlCompletionItemProvider(new SyncConfigSchemaProvider(contextProvider), monaco)
      );

      return () => {
        diagnosticsAdapter.dispose();
        completionProvider.dispose();
      };
    }
  }, [monaco, contextProvider]);

  // Always the selected instance's schema: none while it loads after a switch, so completions and
  // diagnostics never use the previous instance's tables.
  useEffect(() => {
    contextProvider.setSchema(schema);
  }, [schema, contextProvider]);

  // Also runs when the connections go away, e.g. after switching to an instance without any, so
  // diagnostics never check against the previous instance's types.
  useEffect(() => {
    contextProvider.setConnections(toSourceConnectionMap(sourceConnections));
  }, [sourceConnections, contextProvider]);
};
