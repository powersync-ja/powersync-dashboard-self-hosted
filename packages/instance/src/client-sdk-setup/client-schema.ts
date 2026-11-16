/**
 * @fileoverview Generating the client-side SQLite schema from deployed sync config
 * @module client-sdk-setup/client-schema
 */

import {
  type SchemaGenerator,
  schemaGenerators,
  type SourceConnectionDefinition,
  SqlSyncRules,
  StaticSchema
} from '@powersync/service-sync-rules';
import type { InstanceSchema } from '../instance-data/InstanceData';

const GENERATORS: Record<string, SchemaGenerator> = schemaGenerators;

/** The file name a generator's output is saved as, or a plain text name for an unknown one. */
export const clientSchemaFileName = (generatorKey: string) => GENERATORS[generatorKey]?.fileName ?? 'schema.txt';

/**
 * Generates the schema a client SDK declares for the tables `syncConfig` syncs, typed from the
 * source database schema. Throws when the generator is unknown or the sync config can't be parsed.
 */
export function generateClientSchema({
  syncConfig,
  schema,
  generatorKey
}: {
  syncConfig: string;
  schema: InstanceSchema;
  generatorKey: string;
}): string {
  const generator = GENERATORS[generatorKey];
  if (!generator) {
    throw new Error(`No schema generator for ${generatorKey}.`);
  }

  // `InstanceSchema` is the Service's schema response, which `StaticSchema` reads as it is.
  const connections: SourceConnectionDefinition[] = schema.connections;
  const staticSchema = new StaticSchema(connections);
  const parsedSyncConfig = SqlSyncRules.fromYaml(syncConfig, {
    schema: staticSchema,
    defaultSchema: schema.defaultSchema ?? 'public',
    throwOnError: true
  });

  const content = generator.generate(parsedSyncConfig.config, staticSchema);
  return generator.mediaType === 'application/json' ? JSON.stringify(JSON.parse(content), null, 2) : content;
}
