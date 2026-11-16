import { describe, expect, it } from 'vitest';
import { resolveServiceCapabilities } from '~/service/service-capabilities';
import { assessService, checkServiceCompatibility, readServiceStatus } from '~/service/service-status';

const diagnostics = (additions: Record<string, unknown>) => ({ connections: [], ...additions });

describe('Service status from diagnostics', () => {
  it('reads the version and Sync Config management mode', () => {
    expect(readServiceStatus(diagnostics({ service: { version: '1.28.0' }, sync_config_source: 'api' }))).toEqual({
      version: '1.28.0',
      syncConfigManagement: 'api'
    });
    expect(readServiceStatus(diagnostics({ sync_config_source: 'config' }))).toMatchObject({
      syncConfigManagement: 'config'
    });
  });

  it('reads missing, malformed or unrecognised fields as not known', () => {
    expect(readServiceStatus(diagnostics({}))).toEqual({ syncConfigManagement: 'unknown' });
    expect(readServiceStatus(diagnostics({ service: 'v1', sync_config_source: 'file' }))).toEqual({
      syncConfigManagement: 'unknown'
    });
    expect(readServiceStatus(diagnostics({ service: { version: 128 }, sync_config_source: 42 }))).toEqual({
      syncConfigManagement: 'unknown'
    });
    expect(readServiceStatus(null)).toEqual({ syncConfigManagement: 'unknown' });
  });
});

describe('Service assessment', () => {
  const supported = diagnostics({ service: { version: '1.28.0' }, sync_config_source: 'api' });
  const unsupported = diagnostics({ service: { version: '0.0.0-dev-20261015' }, sync_config_source: 'api' });
  const options = { minimumVersion: '1.28.0' };

  it('runs against a supported Service, whether or not the check is skipped', () => {
    for (const shouldSkipVersionCheck of [false, true]) {
      expect(assessService(supported, { ...options, shouldSkipVersionCheck })).toMatchObject({
        status: { version: '1.28.0', syncConfigManagement: 'api' },
        compatibility: { status: 'supported' },
        canRun: true,
        isVersionCheckSkipped: false
      });
    }
  });

  it('refuses an unsupported Service unless the operator skips the check', () => {
    expect(assessService(unsupported, { ...options, shouldSkipVersionCheck: false })).toMatchObject({
      compatibility: { status: 'unsupported', detectedVersion: '0.0.0-dev-20261015' },
      canRun: false,
      isVersionCheckSkipped: false
    });
  });

  it('runs an unsupported Service when the operator skips the check, and says it was skipped', () => {
    expect(assessService(unsupported, { ...options, shouldSkipVersionCheck: true })).toMatchObject({
      compatibility: { status: 'unsupported' },
      canRun: true,
      isVersionCheckSkipped: true
    });
  });
});

describe('Service compatibility', () => {
  it('supports the Minimum Service Version and later', () => {
    expect(checkServiceCompatibility({ version: '1.28.0', syncConfigManagement: 'api' }, '1.28.0')).toEqual({
      status: 'supported'
    });
    expect(checkServiceCompatibility({ version: '1.40.2', syncConfigManagement: 'api' }, '1.28.0')).toEqual({
      status: 'supported'
    });
  });

  it('refuses a Service below the Minimum Service Version, naming both', () => {
    expect(checkServiceCompatibility({ version: '1.27.0', syncConfigManagement: 'api' }, '1.28.0')).toEqual({
      status: 'unsupported',
      minimumVersion: '1.28.0',
      detectedVersion: '1.27.0'
    });
  });

  it('refuses a Service that reports no version, as releases before the minimum don’t', () => {
    expect(checkServiceCompatibility({ syncConfigManagement: 'unknown' }, '1.28.0')).toEqual({
      status: 'unsupported',
      minimumVersion: '1.28.0'
    });
    expect(checkServiceCompatibility({ version: 'nightly', syncConfigManagement: 'api' }, '1.28.0')).toEqual({
      status: 'unsupported',
      minimumVersion: '1.28.0',
      detectedVersion: 'nightly'
    });
  });
});

describe('Service capabilities', () => {
  it('offers every feature on a supported Service with API-managed Sync Config', () => {
    const capabilities = resolveServiceCapabilities({ version: '1.28.0', syncConfigManagement: 'api' });

    expect(Object.values(capabilities).every((capability) => capability.status === 'available')).toBe(true);
  });

  it('disables deploying Config-managed Sync Config and explains how it is managed', () => {
    const capabilities = resolveServiceCapabilities({ version: '1.28.0', syncConfigManagement: 'config' });

    expect(capabilities.deploySyncConfig).toEqual({
      status: 'unavailable',
      reason: expect.stringContaining('PowerSync Service configuration')
    });
    expect(capabilities.editSyncConfig.status).toBe('available');
    expect(capabilities.validateSyncConfig.status).toBe('available');
    expect(capabilities.reprocess.status, 'Reprocess works in both modes').toBe('available');
  });

  it('disables deploying with an explanation when the management mode is unknown', () => {
    const capabilities = resolveServiceCapabilities({ version: '1.28.0', syncConfigManagement: 'unknown' });

    expect(capabilities.deploySyncConfig).toEqual({
      status: 'unknown',
      reason: expect.stringContaining('didn’t report how its Sync Config is managed')
    });
    expect(capabilities.viewSyncConfig.status).toBe('available');
    expect(capabilities.validateSyncConfig.status).toBe('available');
  });

  it('turns off a feature that needs a newer Service, naming the release', () => {
    const capabilities = resolveServiceCapabilities(
      { version: '1.28.0', syncConfigManagement: 'api' },
      { reprocess: '1.29.0', deploySyncConfig: '1.30.0' }
    );

    expect(capabilities.reprocess).toEqual({ status: 'unavailable', reason: 'Requires PowerSync Service v1.29' });
    expect(capabilities.deploySyncConfig).toEqual({
      status: 'unavailable',
      reason: 'Requires PowerSync Service v1.30'
    });
  });

  it('offers features the version table doesn’t list when the Service reports no version, as when the check is skipped', () => {
    const capabilities = resolveServiceCapabilities({ syncConfigManagement: 'api' }, { reprocess: '1.29.0' });

    expect(capabilities.viewSyncConfig.status).toBe('available');
    expect(capabilities.deploySyncConfig.status).toBe('available');
    expect(capabilities.reprocess.status).toBe('unknown');
  });

  it('reports nothing as available before the Service status is known', () => {
    const capabilities = resolveServiceCapabilities(undefined);

    expect(Object.values(capabilities).every((capability) => capability.status === 'unknown')).toBe(true);
  });
});
