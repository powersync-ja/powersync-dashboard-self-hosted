import { describe, expect, it } from 'vitest';
import { resolveSyncConfigVersion } from '../../src/diagnostics/sync-config-version';

/**
 * The single place the version-precedence rule lives: `version_label` from the
 * diagnostics payload wins, and the slot name covers instances that do not
 * report a label yet. The hash always comes from the slot name.
 */
describe('resolveSyncConfigVersion', () => {
  const slotName = 'powersync_68c7e2638086a292515d0c15_7_ca77';

  it('prefers the version label over the slot version', () => {
    expect(resolveSyncConfigVersion('12', slotName)).toEqual({ version: '12', versionHash: 'ca77' });
  });

  it('falls back to the slot version when no label is reported', () => {
    expect(resolveSyncConfigVersion(undefined, slotName)).toEqual({ version: '7', versionHash: 'ca77' });
  });

  it('resolves a version from the label alone when the slot name is unavailable', () => {
    expect(resolveSyncConfigVersion('12', undefined)).toEqual({ version: '12', versionHash: undefined });
  });

  it('resolves nothing when neither source carries a version', () => {
    expect(resolveSyncConfigVersion(undefined, 'not-a-slot-name')).toEqual({
      version: undefined,
      versionHash: undefined
    });
  });
});
