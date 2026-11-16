import { DEFAULT_TAG, type SourceConnectionMap } from '@powersync/service-sync-rules';
import type { InstanceSourceConnection } from '../../../instance-data/InstanceData';

/**
 * Keys an instance's source connections by tag, as the sync config validator needs to check
 * source-specific options such as MongoDB filter expressions. Untagged connections use the
 * Service's default tag. Returns undefined when the instance has no connections, so the validator
 * reports missing connection types rather than an unknown connection.
 */
export const toSourceConnectionMap = (
  connections: readonly InstanceSourceConnection[] | undefined
): SourceConnectionMap | undefined => {
  if (!connections?.length) {
    return undefined;
  }
  return Object.fromEntries(
    connections.map((connection) => [connection.tag ?? DEFAULT_TAG, { type: connection.type }])
  );
};
