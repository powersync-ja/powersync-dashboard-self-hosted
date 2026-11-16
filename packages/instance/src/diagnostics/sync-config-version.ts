/** Reads the version and hash encoded in a replication slot name, e.g. `powersync_<id>_7_ca77`. */
export const extractSyncConfigSlotVersion = (slotName: string | undefined) => {
  if (!slotName) {
    return null;
  }
  const match = slotName.match(/^powersync.*_([^_]+)_([^_]+)$/);
  if (match && match.length === 3) {
    return { version: match[1], versionHash: match[2] };
  }
  return null;
};

/**
 * Resolves the version of a deployed sync config. `version_label` from the diagnostics payload
 * wins when present; otherwise fall back to the version encoded in the replication slot name for
 * instances that do not report it yet.
 *
 * The hash only ever comes from the slot name.
 */
export const resolveSyncConfigVersion = (versionLabel: string | null | undefined, slotName: string | undefined) => {
  const slot = extractSyncConfigSlotVersion(slotName);
  return { version: versionLabel ?? slot?.version, versionHash: slot?.versionHash };
};
