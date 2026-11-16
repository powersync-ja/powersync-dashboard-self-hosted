import type { InstanceSchema } from '../../../instance-data/InstanceData';
import { CompatibilityContext, generateSqlFunctions, REQUEST_FUNCTIONS } from '@powersync/service-sync-rules';
import type { SyncConfigContextProvider } from './SyncConfigContextProvider';
import { mergeSchemas } from './schemaMerge';
import { BUCKET_SCHEMA, DEMO_SCHEMA } from './sql-schema.constants';
import { type ContextProvider, type DBFunction, DBKEYWORDS } from './sql-context.types';

export class SyncConfigSchemaProvider implements ContextProvider {
  constructor(private contextProvider: SyncConfigContextProvider) {}

  async getKeywords() {
    return DBKEYWORDS;
  }

  async getFunctions(): Promise<DBFunction[]> {
    const sqlFunctions = Object.entries(SyncConfigSchemaProvider.sqlFunctions).map((entry): DBFunction => {
      const [name, fn] = entry;
      const label =
        fn.debugName +
        '(' +
        fn.parameters
          .map((param) => {
            if (param.optional) {
              return `[${param.name}]`;
            }
            return param.name;
          })
          .join(', ') +
        ')';
      const insertSnippet =
        fn.debugName +
        '(' +
        fn.parameters
          .filter((param) => !param.optional)
          .map((param, index) => {
            if (index == 0) {
              return `\${0:${param.name}}`;
            } else {
              return param.name;
            }
          })
          .join(', ') +
        ')';

      return {
        name: name,
        label: label,
        insertSnippet: insertSnippet,
        detail: fn.detail,
        documentation: fn.documentation
      };
    });

    // TODO: Use stream functions instead if we're defining a stream.
    const parameterFunctions = Object.values(REQUEST_FUNCTIONS).map((fn): DBFunction => {
      return {
        name: fn.debugName,
        label: fn.debugName + '()',
        insertSnippet: fn.debugName + '()$0',
        detail: fn.detail,
        documentation: fn.documentation
      };
    });

    return [...sqlFunctions, ...parameterFunctions];
  }

  getSchema(): InstanceSchema {
    const baseSchema = this.contextProvider.getSchema() ?? DEMO_SCHEMA;
    // HACK: add autocomplete for token_parameters and bucket
    const merged = mergeSchemas([baseSchema, BUCKET_SCHEMA]);
    // Clone before modifying
    return merged;
  }

  // The compatibility context we pass in here doesn't matter: It changes the implementation of some SQL functions, but
  // we only care about function names and descriptions.
  static sqlFunctions = generateSqlFunctions(CompatibilityContext.FULL_BACKWARDS_COMPATIBILITY).named;
}
