/**
 * @fileoverview The client-side schema for the instance shown, generated for one client SDK
 * @module client-sdk-setup/useClientSchema
 */

import { useEffect, useEffectEvent, useMemo } from 'react';
import type { Capability } from '../instance-data/InstanceData';
import { errorMessageOr } from '../instance-data/error-message';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { useInstanceSchemaQuery } from '../sync-config/data/schema-query';
import { useSyncConfigFormat, useSyncConfigQuery } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import { clientSchemaFileName, generateClientSchema } from './client-schema';

/** `unavailable`: nothing to generate from yet, or the instance can't report what it needs. */
export type ClientSchemaState =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: string }
  | { status: 'error'; message: string }
  | { status: 'ready'; schema: string; fileName: string };

const SCHEMA_UNAVAILABLE_REASON = 'The client-side schema is unavailable for this instance.';

/** `unknown` without a reason is still loading; with one, the app has said why it won't resolve. */
const blockedBy = (capability: Capability): ClientSchemaState | null => {
  if (capability.status === 'available') {
    return null;
  }
  if (capability.status === 'unknown' && !capability.reason) {
    return { status: 'loading' };
  }
  return { status: 'unavailable', reason: capability.reason ?? SCHEMA_UNAVAILABLE_REASON };
};

/**
 * Generates the schema from the latest deployed sync config, the one deploying when there is one,
 * and the source database schema. Both are read per instance, so another instance's schema never
 * shows while the next one loads.
 */
export function useClientSchema(generatorKey: string): ClientSchemaState {
  const { capabilities, track } = useInstanceData();
  const syncConfigFormat = useSyncConfigFormat();
  const syncConfigQuery = useSyncConfigQuery();
  const schemaQuery = useInstanceSchemaQuery();
  const syncConfig = syncConfigQuery.data && (syncConfigQuery.data.deploying ?? syncConfigQuery.data.active)?.content;
  const schema = schemaQuery.data;

  // Parsing sync config and generating the schema is too much work to repeat on every render.
  const generated = useMemo((): ClientSchemaState | null => {
    if (!syncConfig || !schema) {
      return null;
    }
    try {
      return {
        status: 'ready',
        schema: generateClientSchema({ syncConfig, schema, generatorKey }),
        fileName: clientSchemaFileName(generatorKey)
      };
    } catch (error) {
      return { status: 'error', message: errorMessageOr(error, 'The deployed sync config could not be read.') };
    }
  }, [generatorKey, schema, syncConfig]);

  const state = resolveClientSchemaState({
    blocked: blockedBy(capabilities.viewSyncConfig) ?? blockedBy(capabilities.schema),
    term: syncConfigTerm(syncConfigFormat),
    syncConfigQuery,
    schemaQuery,
    syncConfig,
    generated
  });

  // Once per schema generated: a new adapter snapshot with the same schema isn't a new one.
  const trackGenerated = useEffectEvent(() => track?.({ name: 'client-schema-generate' }));
  const generatedSchema = state.status === 'ready' ? state.schema : null;
  useEffect(() => {
    if (generatedSchema !== null) {
      trackGenerated();
    }
  }, [generatedSchema]);

  return state;
}

interface QueryState {
  status: 'pending' | 'error' | 'success';
  error: unknown;
  data?: unknown;
}

/** A query with nothing to show yet: still loading, or failed before it read anything. */
const unresolved = (query: QueryState, failure: string): ClientSchemaState | null => {
  if (query.status === 'pending') {
    return { status: 'loading' };
  }
  if (query.data === undefined) {
    return { status: 'error', message: errorMessageOr(query.error, failure) };
  }
  return null;
};

function resolveClientSchemaState({
  blocked,
  term,
  syncConfigQuery,
  schemaQuery,
  syncConfig,
  generated
}: {
  blocked: ClientSchemaState | null;
  term: string;
  syncConfigQuery: QueryState;
  schemaQuery: QueryState;
  syncConfig: string | undefined;
  generated: ClientSchemaState | null;
}): ClientSchemaState {
  if (blocked) {
    return blocked;
  }
  const syncConfigUnresolved = unresolved(syncConfigQuery, `The deployed ${term} could not be read.`);
  if (syncConfigUnresolved) {
    return syncConfigUnresolved;
  }
  if (!syncConfig) {
    return { status: 'unavailable', reason: `Deploy ${term} to generate a client-side schema.` };
  }
  return unresolved(schemaQuery, 'The source database schema could not be read.') ?? generated ?? { status: 'loading' };
}
