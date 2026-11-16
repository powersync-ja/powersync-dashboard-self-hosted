/**
 * @fileoverview YAML schema completion, hover and formatting for the sync config editors
 * @module sync-config/editor/monaco/monacoYaml
 */

import { registerMonacoWorker, type Monaco } from '@powersync-dashboard/ui/monaco';
import { syncConfigSchema } from '@powersync/service-sync-rules';
import type * as MONACO from 'monaco-editor';
import { configureMonacoYaml, type MonacoYaml, type MonacoYamlOptions } from 'monaco-yaml';
import { SYNC_CONFIG_MODEL_PATHS } from './sync-config-model';
import YamlWorker from './yaml.worker?worker';

export const MONACO_YAML_CONFIG = {
  enableSchemaRequest: false,
  hover: true,
  completion: true,
  // PowerSync's diagnostics adapter already validates YAML and SQL together.
  validate: false,
  format: { enable: true },
  schemas: [
    {
      uri: 'powersync://schemas/sync-config.json',
      fileMatch: Object.values(SYNC_CONFIG_MODEL_PATHS).map((path) => `**/${path}`),
      schema: syncConfigSchema
    }
  ]
} satisfies MonacoYamlOptions;

let monacoYaml: MonacoYaml | undefined;

/**
 * Registers monaco-yaml with the sync config schema, once for the app lifetime and shared by the
 * normal and diff editors. monaco-yaml takes a single global options set, so every YAML schema
 * lives here, each scoped to its editors' model paths.
 */
export const configureSyncConfigYaml = (monaco: Monaco): MonacoYaml => {
  if (monacoYaml) {
    return monacoYaml;
  }
  registerMonacoWorker('yaml', () => new YamlWorker());
  // monaco-yaml uses the pre-0.55 worker options. Monaco's top-level helper adapts those options
  // to an explicit worker and sends its initialization data.
  monacoYaml = configureMonacoYaml(
    {
      ...monaco,
      editor: {
        ...monaco.editor,
        createWebWorker<T extends object>(options: MONACO.IWebWorkerOptions | MONACO.editor.IInternalWebWorkerOptions) {
          if ('worker' in options) {
            return monaco.editor.createWebWorker<T>(options);
          }
          return monaco.createWebWorker<T>(options);
        }
      }
    },
    MONACO_YAML_CONFIG
  );
  return monacoYaml;
};

if (import.meta.hot) {
  import.meta.hot.dispose(() => monacoYaml?.dispose());
}
