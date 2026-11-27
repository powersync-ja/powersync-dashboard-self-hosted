/**
 * @fileoverview The Self-hosted Dashboard's adapter for shared instance features
 * @module service/service-instance-data
 *
 * Builds `InstanceData` over the PowerSync Service's own routes, reached through the dashboard's
 * same-origin proxy. Capabilities come from what the Service reports on diagnostics;
 * drafts stay in the browser. The contract is `InstanceData`'s JSDoc and `describeInstanceDataContract`.
 */

import {
  type DeployedSyncConfig,
  type InstanceData,
  type InstanceRequestOptions,
  InstanceRequestTimeoutError,
  type InstanceSchema,
  InstanceUnreachableError,
  type ServiceDiagnostics,
  type SyncConfigDraftStore,
  type SyncRulesMigrator
} from '@powersync-dashboard/instance';
import { resolveServiceCapabilities } from './service-capabilities';
import type { ServiceClient } from './service-client';
import { findServiceRequestError } from './service-errors';
import {
  acceptedResponse,
  currentSyncConfigResponse,
  diagnosticsResponse,
  NO_ACTIVE_SYNC_CONFIG_CODE,
  schemaResponse,
  validateResponse
} from './service-responses';
import type { ServiceStatus } from './service-status';

/** The dashboard serves exactly one instance, so its identity is a constant. */
export const SELF_HOSTED_INSTANCE_ID = 'self-hosted';

/** What the adapter is built over, for as long as the app runs. */
export interface ServiceInstanceDependencies {
  client: ServiceClient;
  drafts: SyncConfigDraftStore;
  /** The public URL client SDKs connect to, from runtime configuration; empty when not configured */
  clientUrl: string;
  loadSyncRulesMigrator: () => Promise<SyncRulesMigrator>;
}

/** What the Service last reported, which shared features' `InstanceData` is built from. */
export interface ServiceSnapshot {
  /** From the latest diagnostics; `undefined` before they are read, which leaves every capability unknown */
  status: ServiceStatus | undefined;
}

/**
 * The one PowerSync Service the dashboard serves. Its diagnostics read is the same for the app's
 * lifetime, so the app's own gate shares its cache entry and polling with shared features'.
 */
export interface ServiceInstance extends Pick<InstanceData, 'instanceId' | 'getDiagnostics'> {
  /** The adapter for shared features, as of what the Service last reported */
  snapshot(snapshot: ServiceSnapshot): InstanceData;
}

const UNREACHABLE_SUFFIX = ' Checking again shortly.';

/** Reads diagnostics, reporting a Service nobody answered for as unreachable. */
const readServiceDiagnostics = async (
  client: ServiceClient,
  {
    signal,
    shouldIncludeSyncConfigContent = false
  }: InstanceRequestOptions & { shouldIncludeSyncConfigContent?: boolean } = {}
): Promise<ServiceDiagnostics> => {
  try {
    return await client.request('diagnostics', {
      body: shouldIncludeSyncConfigContent ? { sync_rules_content: true } : {},
      signal,
      schema: diagnosticsResponse
    });
  } catch (error) {
    const failure = findServiceRequestError(error);
    if (failure?.isUnreachable) {
      throw new InstanceUnreachableError(failure.message + UNREACHABLE_SUFFIX, { cause: error });
    }
    throw error;
  }
};

/**
 * The active and deploying sync config. `/current` reports nothing until a sync config is active,
 * so a first deployment still processing is read from diagnostics instead.
 */
const readDeployedSyncConfig = async (
  client: ServiceClient,
  { signal }: InstanceRequestOptions = {}
): Promise<DeployedSyncConfig> => {
  try {
    const { current, next } = await client.request('currentSyncConfig', { signal, schema: currentSyncConfigResponse });
    return {
      active: { content: current.content },
      ...(next ? { deploying: { content: next.content } } : {})
    };
  } catch (error) {
    if (findServiceRequestError(error)?.code !== NO_ACTIVE_SYNC_CONFIG_CODE) {
      throw error;
    }
  }
  const diagnostics = await readServiceDiagnostics(client, { signal, shouldIncludeSyncConfigContent: true });
  const deployingContent = diagnostics.deploying_sync_rules?.content;
  return deployingContent === undefined ? {} : { deploying: { content: deployingContent } };
};

const readSchema = async (client: ServiceClient, { signal }: InstanceRequestOptions = {}): Promise<InstanceSchema> => {
  const schema = await client.request('schema', { body: {}, signal, schema: schemaResponse });
  return {
    connections: schema.connections.map((connection) => ({
      id: connection.id,
      tag: connection.tag,
      schemas: connection.schemas.map((databaseSchema) => ({
        name: databaseSchema.name,
        tables: databaseSchema.tables.map((table) => ({
          name: table.name,
          columns: table.columns.map((column) => ({
            name: column.name,
            type: column.type ?? column.internal_type ?? '',
            pg_type: column.pg_type,
            sqlite_type: column.sqlite_type,
            internal_type: column.internal_type
          }))
        }))
      }))
    })),
    defaultConnectionTag: schema.defaultConnectionTag,
    defaultSchema: schema.defaultSchema
  };
};

export const createServiceInstance = ({
  client,
  drafts,
  clientUrl,
  loadSyncRulesMigrator
}: ServiceInstanceDependencies): ServiceInstance => {
  const getDiagnostics: InstanceData['getDiagnostics'] = (options) => readServiceDiagnostics(client, options);
  const getSyncConfig: InstanceData['getSyncConfig'] = (options) => readDeployedSyncConfig(client, options);
  const getSchema: InstanceData['getSchema'] = (options) => readSchema(client, options);

  const validateSyncConfig: InstanceData['validateSyncConfig'] = async (content) => {
    try {
      const { errors } = await client.request('validate', {
        body: { sync_rules: content },
        schema: validateResponse
      });
      return {
        errors: errors.map(({ level, message, location }) => ({
          level,
          message,
          ...(location ? { location: { start_offset: location.start_offset, end_offset: location.end_offset } } : {})
        }))
      };
    } catch (error) {
      if (findServiceRequestError(error)?.kind === 'service-timeout') {
        throw new InstanceRequestTimeoutError('Validation timed out.', { cause: error });
      }
      throw error;
    }
  };

  const deploySyncConfig: InstanceData['deploySyncConfig'] = async (content) => {
    await client.request('deploySyncConfig', { body: { content }, schema: acceptedResponse });
    // Accepted. The deploying state is `getSyncConfig`'s and diagnostics' to report.
  };

  const reprocess: InstanceData['reprocess'] = async () => {
    await client.request('reprocess', { body: {}, schema: acceptedResponse });
  };

  return {
    instanceId: SELF_HOSTED_INSTANCE_ID,
    getDiagnostics,
    snapshot: ({ status }) => ({
      instanceId: SELF_HOSTED_INSTANCE_ID,
      // `InstanceDataProvider` refuses actions these don't allow, such as deploying Config-managed Sync Config.
      capabilities: resolveServiceCapabilities(status),
      connectionUrls: { client: clientUrl },
      // The Service doesn't report client auth, so the Supabase authenticator is offered switched off.
      supabaseAuth: undefined,
      getDiagnostics,
      getSyncConfig,
      // No `subscribeToSyncConfig`: the Service doesn't announce deployments, and the shared
      // package reads the deployed sync config again whenever diagnostics show one.
      syncConfigDrafts: drafts,
      getSchema,
      validateSyncConfig,
      deploySyncConfig,
      reprocess,
      loadSyncRulesMigrator
      // No `track`: the Self-hosted Dashboard sends no telemetry.
    })
  };
};
