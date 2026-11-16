/**
 * @fileoverview What the PowerSync Service says about itself, and whether this dashboard supports it
 * @module service/service-status
 *
 * The Service reports its version and Sync Config management mode on diagnostics
 * (powersync-dashboard#597). Releases before the Minimum Service Version report none of them; the
 * dashboard reads only these fields and never guesses a version from the shape of a response.
 */

import { isServiceVersionAtLeast } from '@powersync-dashboard/instance';
import { z } from 'zod';

/**
 * This release's Minimum Service Version: the first Service release that reports the diagnostics
 * additions. Provisional until that release ships (powersync-dashboard#597); raise it only
 * deliberately, in at least a minor dashboard release.
 */
export const MINIMUM_SERVICE_VERSION = '1.27.0';

/**
 * Who owns the Service's Sync Config: its own configuration (`config`), or deployments through
 * its API (`api`). `unknown` when the Service doesn't say, which never implies either.
 */
export type SyncConfigManagement = 'config' | 'api' | 'unknown';

export interface ServiceStatus {
  version?: string;
  syncConfigManagement: SyncConfigManagement;
}

/** The diagnostics additions. Each field reads as absent when missing or malformed. */
const serviceStatusFields = z.object({
  service: z
    .looseObject({
      version: z.string().optional().catch(undefined)
    })
    .optional()
    .catch(undefined),
  sync_config_source: z.enum(['config', 'api']).optional().catch(undefined)
});

/** Reads the Service's version and Sync Config management mode from a diagnostics snapshot. */
export const readServiceStatus = (diagnostics: unknown): ServiceStatus => {
  const parsed = serviceStatusFields.safeParse(diagnostics);
  if (!parsed.success) {
    return { syncConfigManagement: 'unknown' };
  }
  const { service, sync_config_source } = parsed.data;
  return {
    ...(service?.version ? { version: service.version } : {}),
    syncConfigManagement: sync_config_source ?? 'unknown'
  };
};

export type ServiceCompatibility =
  | { status: 'supported' }
  | {
      status: 'unsupported';
      minimumVersion: string;
      /** Absent when the Service reports none, as releases before the minimum don't */
      detectedVersion?: string;
    };

/** Whether this dashboard runs against the Service: at the Minimum Service Version or later. */
export const checkServiceCompatibility = (
  { version }: ServiceStatus,
  minimumVersion: string = MINIMUM_SERVICE_VERSION
): ServiceCompatibility => {
  if (version && isServiceVersionAtLeast(version, minimumVersion)) {
    return { status: 'supported' };
  }
  return { status: 'unsupported', minimumVersion, ...(version ? { detectedVersion: version } : {}) };
};

export interface ServiceAssessmentOptions {
  /** Whether the operator runs the dashboard below the Minimum Service Version anyway */
  shouldSkipVersionCheck: boolean;
  minimumVersion?: string;
}

/** What the dashboard makes of a diagnostics snapshot: what the Service says, and whether to run. */
export interface ServiceAssessment {
  status: ServiceStatus;
  compatibility: ServiceCompatibility;
  /** Supported, or unsupported while the operator skips the version check */
  canRun: boolean;
  /** Running below the Minimum Service Version only because the operator skips the version check */
  isVersionCheckSkipped: boolean;
}

/** The one decision every reader of the Service's status shares: the gate, its polling and the shell. */
export const assessService = (
  diagnostics: unknown,
  { shouldSkipVersionCheck, minimumVersion }: ServiceAssessmentOptions
): ServiceAssessment => {
  const status = readServiceStatus(diagnostics);
  const compatibility = checkServiceCompatibility(status, minimumVersion);
  const isUnsupported = compatibility.status === 'unsupported';
  return {
    status,
    compatibility,
    canRun: !isUnsupported || shouldSkipVersionCheck,
    isVersionCheckSkipped: isUnsupported && shouldSkipVersionCheck
  };
};
