import { DASHBOARD_VERSION } from '~/config/dashboard-version';
import type { ServiceStatus } from '~/service/service-status';

/** One line for a support request: both releases, and whether the version check was skipped. */
export const describeVersions = ({ version }: ServiceStatus, isVersionCheckSkipped: boolean) => {
  const service = `PowerSync Service ${version ? `v${version}` : '(version unknown)'}`;
  const skipped = isVersionCheckSkipped ? ' (unsupported, version check skipped)' : '';
  return `PowerSync Self-hosted Dashboard v${DASHBOARD_VERSION}, ${service}${skipped}`;
};
