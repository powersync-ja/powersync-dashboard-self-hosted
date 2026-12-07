import { useDeployedSyncConfig } from '../sync-config/data/useDeployedSyncConfig';
import { useSourceSchemaQuery } from '../sync-config/data/useSourceSchemaQuery';
import { useMemo } from 'react';
import { inferConnectionParameterKinds } from './connectionParameterKinds';
import { inferConnectionParameterKeys } from './connectionParameters';

interface ConnectionParameterHintsVariables {
  /** Whether a form is showing that needs the kinds, which reading the source schema costs. */
  isEnabled: boolean;
}

/** The connection parameters the deployed Sync Config reads, to offer as keys, and the kind of value each needs. */
export function useConnectionParameterHints({ isEnabled }: ConnectionParameterHintsVariables) {
  const { data: syncConfig } = useDeployedSyncConfig();
  // Reading a MongoDB schema samples the database, so it is fetched once.
  const { data: sourceSchema, isFetching } = useSourceSchemaQuery(isEnabled);
  const definition = syncConfig?.definition;
  // Compiling the Sync Config is the costly part, so it reruns only when the config or the schema changes.
  const parameterKinds = useMemo(
    () => inferConnectionParameterKinds(definition, sourceSchema),
    [definition, sourceSchema]
  );
  // The regexes still run: a stream this parser version rejects is missing from the plan, not from the config.
  // Kept the same between renders, as the rows offering these keys can number in the hundreds.
  const parsed = syncConfig?.parsed;
  const suggestedKeys = useMemo(
    () => [...new Set([...(parameterKinds?.keys() ?? []), ...inferConnectionParameterKeys(parsed)])],
    [parameterKinds, parsed]
  );
  // Until the schema settles every key is untyped, so a value typed now could go as the wrong kind.
  return { parameterKinds, suggestedKeys, isSchemaPending: isEnabled && isFetching };
}
