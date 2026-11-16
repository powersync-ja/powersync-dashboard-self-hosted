/**
 * @fileoverview The whole-app state below the Minimum Service Version
 * @module components/service-status/UnsupportedServiceVersion
 */

import { formatServiceVersion } from '@powersync-dashboard/instance';
import { Button, LoadingButton } from '@powersync-dashboard/ui';
import { ExternalLink, RefreshCw, TriangleAlert } from 'lucide-react';
import { SELF_HOSTING_DOCS_URL } from '~/config/docs-links';
import type { ServiceCompatibility } from '~/service/service-status';
import { StatusScreen } from './StatusScreen';

interface UnsupportedServiceVersionProps {
  compatibility: Extract<ServiceCompatibility, { status: 'unsupported' }>;
  isRetrying: boolean;
  onRetry: () => void;
}

/** The dashboard refuses to run against an older Service, rather than degrading. */
export function UnsupportedServiceVersion({ compatibility, isRetrying, onRetry }: UnsupportedServiceVersionProps) {
  const { minimumVersion, detectedVersion } = compatibility;

  return (
    <StatusScreen
      title="Unsupported Service Version"
      icon={<TriangleAlert className="size-5 text-warning" />}
      description={`This dashboard needs PowerSync Service ${formatServiceVersion(minimumVersion)} or later.`}
      actions={
        <div className="flex items-center gap-2">
          <LoadingButton variant="outline" size="sm" loading={isRetrying} onClick={onRetry}>
            <RefreshCw />
            Check Again
          </LoadingButton>
          <Button size="sm" asChild>
            <a href={SELF_HOSTING_DOCS_URL} target="_blank" rel="noopener noreferrer">
              Upgrade Docs
              <ExternalLink />
            </a>
          </Button>
        </div>
      }>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        <dt className="text-foreground-light">Minimum Service Version</dt>
        <dd className="font-mono">{formatServiceVersion(minimumVersion)}</dd>
        <dt className="text-foreground-light">Detected Service Version</dt>
        <dd className="font-mono">{detectedVersion ? formatServiceVersion(detectedVersion) : 'Not reported'}</dd>
      </dl>
      <p className="text-foreground-light">
        {detectedVersion
          ? 'Upgrade the PowerSync Service to use this dashboard, or keep using a dashboard release that supports your Service version.'
          : 'This Service doesn’t report its version, which releases before the minimum don’t. Upgrade the PowerSync Service to use this dashboard.'}
      </p>
    </StatusScreen>
  );
}
