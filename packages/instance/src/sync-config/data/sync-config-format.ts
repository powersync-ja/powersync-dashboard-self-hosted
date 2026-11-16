import { parse } from 'yaml';
import type { DeployedSyncConfig, SyncConfigFormat } from '../../instance-data/InstanceData';

/**
 * Tells Sync Rules (`bucket_definitions`) from Sync Streams by the YAML itself. Content that isn't
 * a YAML map, including empty or unparsable content, counts as Sync Streams.
 */
export const detectSyncConfigFormat = (content: string): SyncConfigFormat => {
  try {
    const parsed: unknown = parse(content);
    if (typeof parsed === 'object' && parsed !== null && 'bucket_definitions' in parsed) {
      return 'sync-rules';
    }
  } catch {
    // Half-typed YAML is normal while editing; it is still Sync Streams until it says otherwise.
  }
  return 'sync-streams';
};

/**
 * The terminology the instance's sync config uses: the deploying config's while one is processing,
 * else the active one's, and Sync Streams before anything is deployed.
 */
export const resolveSyncConfigFormat = (deployed: DeployedSyncConfig | undefined): SyncConfigFormat => {
  const latestContent = deployed?.deploying?.content ?? deployed?.active?.content;
  return latestContent === undefined ? 'sync-streams' : detectSyncConfigFormat(latestContent);
};
