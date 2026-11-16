/**
 * @fileoverview The Sync Rules to Sync Streams migrator, loaded when the editor offers migration
 * @module service/sync-rules-migrator
 */

import type { SyncRulesMigrator } from '@powersync-dashboard/instance';

let migrator: Promise<SyncRulesMigrator> | undefined;

/** Loads the migrator's WebAssembly once, from the dashboard's own bundle. */
export const loadSyncRulesMigrator = (): Promise<SyncRulesMigrator> => {
  migrator ??= (async () => {
    const [{ instantiate }, { default: wasmUrl }] = await Promise.all([
      import('@powersync/sync-config-tools'),
      import('@powersync/sync-config-tools/compiled.wasm?url')
    ]);
    return instantiate(fetch(wasmUrl));
  })();
  // A failed load can be tried again later.
  migrator.catch(() => {
    migrator = undefined;
  });
  return migrator;
};
