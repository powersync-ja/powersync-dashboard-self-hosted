import { useMemo } from 'react';
import { parse } from 'yaml';
import { useSyncConfigQuery } from './sync-config-query';

/**
 * The Sync Config serving clients, as its YAML and what that parses to, for the parts of Sync Test
 * that read it. While none is known to be active, the one deploying: Cloud keeps only the latest
 * config, and reports it as deploying until its deployment finishes. No data until it is read, or
 * while nothing is deployed. `isEmpty` holds while nothing is active, as there is nothing to sync yet.
 */
export function useDeployedSyncConfig() {
  const { data, isPending, isSuccess } = useSyncConfigQuery();
  const active = data?.active?.content;
  const definition = active ?? data?.deploying?.content;
  const deployed = useMemo(
    () => (definition?.trim() ? { definition, parsed: parseConfig(definition) } : undefined),
    [definition]
  );
  return { data: deployed, isPending, isEmpty: isSuccess && !active?.trim() };
}

/** Null when the YAML doesn't parse, which the readers take as a config that reads nothing. */
function parseConfig(definition: string): unknown {
  try {
    return parse(definition);
  } catch {
    return null;
  }
}
