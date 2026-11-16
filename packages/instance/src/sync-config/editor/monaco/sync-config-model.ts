/**
 * Model paths of the sync config editors. The YAML schema, SQL completions and
 * diagnostics only apply to models at these paths.
 */
export const SYNC_CONFIG_MODEL_PATHS = {
  editor: 'sync_config.yaml',
  diffOriginal: 'sync_config.original.yaml',
  diffModified: 'sync_config.modified.yaml'
} as const;

/**
 * Whether a Monaco model belongs to a sync config editor, so SQL completions and
 * diagnostics leave other YAML editors alone.
 */
export const isSyncConfigModel = (uri: { path: string }): boolean => {
  const fileName = uri.path.split('/').pop();
  return Object.values(SYNC_CONFIG_MODEL_PATHS).some((path) => path === fileName);
};
