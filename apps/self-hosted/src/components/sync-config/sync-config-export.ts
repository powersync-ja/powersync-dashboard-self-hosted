export const SYNC_CONFIG_FILE_NAME = 'sync-config.yaml';

/** Saves `content` as a YAML file through the browser's download. */
export const downloadYaml = (content: string) => {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/yaml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = SYNC_CONFIG_FILE_NAME;
  link.click();
  // Revoking in the same task can cancel the download before the browser has started it.
  setTimeout(() => URL.revokeObjectURL(url), 0);
};
