import { useMemo } from 'react';
import { parse } from 'yaml';
import { useSyncConfigQuery } from './sync-config-query';

/**
 * The Sync Config serving clients, as its YAML and what that parses to, for the parts of Sync Test
 * that read it. No data until it is read, or while nothing is deployed.
 */
export function useDeployedSyncConfig() {
  const { data, isPending, isSuccess } = useSyncConfigQuery();
  const definition = data?.active?.content;
  const deployed = useMemo(
    () => (definition?.trim() ? { definition, parsed: parseConfig(definition) } : undefined),
    [definition]
  );
  return { data: deployed, isPending, isEmpty: isSuccess && !deployed };
}

/** Null when the YAML doesn't parse, which the readers take as a config that reads nothing. */
function parseConfig(definition: string): unknown {
  try {
    return parse(definition);
  } catch {
    return null;
  }
}
