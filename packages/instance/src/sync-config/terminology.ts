import type { SyncConfigFormat } from '../instance-data/InstanceData';

/** The product name for the instance's sync config, in Title Case. */
export const syncConfigTerm = (format: SyncConfigFormat) => (format === 'sync-rules' ? 'Sync Rules' : 'Sync Streams');
