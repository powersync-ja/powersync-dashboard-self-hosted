/**
 * @fileoverview Query keys for shared instance features
 * @module instance-data/keys
 *
 * Exported so the hosting app can invalidate shared entries after its own mutations.
 */

/** The actions shared features run against an instance, each tracked as a mutation. */
export type InstanceAction = 'deploy' | 'reprocess' | 'migrate' | 'validate';

export const instanceDataKeys = {
  all: ['instance-data'] as const,
  instance: (instanceId: string) => [...instanceDataKeys.all, instanceId] as const,
  diagnostics: (instanceId: string) => [...instanceDataKeys.instance(instanceId), 'diagnostics'] as const,
  syncConfig: (instanceId: string) => [...instanceDataKeys.instance(instanceId), 'sync-config'] as const,
  syncConfigDraft: (instanceId: string) => [...instanceDataKeys.instance(instanceId), 'sync-config-draft'] as const,
  schema: (instanceId: string) => [...instanceDataKeys.instance(instanceId), 'schema'] as const,
  /** The mutation key an action runs under, so whether it is still running outlives the page that started it. */
  action: (instanceId: string, action: InstanceAction) =>
    [...instanceDataKeys.instance(instanceId), 'action', action] as const,
  /** Authenticator and uploader templates are the same for every instance, so they are cached once. */
  clientConnectionSnippet: (kind: string, snippetId: string) =>
    [...instanceDataKeys.all, 'client-connection-snippet', kind, snippetId] as const
};
