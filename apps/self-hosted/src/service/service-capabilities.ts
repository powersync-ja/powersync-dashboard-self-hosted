/**
 * @fileoverview What shared features can do against this Service, and why not
 * @module service/service-capabilities
 */

import {
  type Capability,
  type InstanceCapabilities,
  resolveServiceVersionCapability,
  SERVICE_FEATURE_VERSIONS,
  type ServiceFeatureVersions
} from '@powersync-dashboard/instance';
import type { ServiceStatus } from './service-status';

export const CONFIG_MANAGED_DEPLOY_REASON =
  'Sync Config is managed in the PowerSync Service configuration, so it can’t be deployed from the dashboard.';
export const UNKNOWN_MANAGEMENT_DEPLOY_REASON =
  'The PowerSync Service didn’t report how its Sync Config is managed, so deploying from the dashboard is disabled.';

const UNKNOWN: Capability = { status: 'unknown' };

/**
 * Every feature is available on a supported Service unless the version table says it needs a newer
 * release. Deploying also needs API-managed Sync Config; editing a draft needs nothing, since drafts
 * stay in the browser.
 */
export const resolveServiceCapabilities = (
  status: ServiceStatus | undefined,
  featureVersions: ServiceFeatureVersions = SERVICE_FEATURE_VERSIONS
): InstanceCapabilities => {
  if (!status) {
    return {
      diagnostics: UNKNOWN,
      viewSyncConfig: UNKNOWN,
      editSyncConfig: UNKNOWN,
      validateSyncConfig: UNKNOWN,
      deploySyncConfig: UNKNOWN,
      schema: UNKNOWN,
      reprocess: UNKNOWN
    };
  }

  const byVersion = (feature: keyof InstanceCapabilities) =>
    resolveServiceVersionCapability(feature, status.version, featureVersions);

  const resolveDeploy = (): Capability => {
    if (status.syncConfigManagement === 'config') {
      return { status: 'unavailable', reason: CONFIG_MANAGED_DEPLOY_REASON };
    }
    if (status.syncConfigManagement === 'unknown') {
      return { status: 'unknown', reason: UNKNOWN_MANAGEMENT_DEPLOY_REASON };
    }
    return byVersion('deploySyncConfig');
  };

  return {
    diagnostics: byVersion('diagnostics'),
    viewSyncConfig: byVersion('viewSyncConfig'),
    editSyncConfig: { status: 'available' },
    validateSyncConfig: byVersion('validateSyncConfig'),
    deploySyncConfig: resolveDeploy(),
    schema: byVersion('schema'),
    reprocess: byVersion('reprocess')
  };
};
