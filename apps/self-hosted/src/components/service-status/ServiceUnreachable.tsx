/**
 * @fileoverview The whole-app state when diagnostics can't be read
 * @module components/service-status/ServiceUnreachable
 *
 * Each failure gets the guidance its response supports. A gateway failure the dashboard's proxy
 * didn't describe is never guessed into a cause.
 */

import { formatDateTime, LoadingButton } from '@powersync-dashboard/ui';
import { CircleAlert, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { SERVICE_CONFIGURATION_DOCS_URL } from '~/config/docs-links';
import { findServiceRequestError, type ServiceFailureKind } from '~/service/service-errors';
import { InlineCode } from '~/components/InlineCode';
import { StatusScreen } from './StatusScreen';

interface Troubleshooting {
  /** In Title Case */
  title: string;
  /**
   * How far the request got, in sentence case. Without one, the failure's own message is shown,
   * for the kinds whose message says more than the title.
   */
  description?: ReactNode;
  /** The steps, as list items */
  steps: ReactNode;
}

const TROUBLESHOOTING: Record<ServiceFailureKind | 'unknown', Troubleshooting> = {
  'dashboard-unreachable': {
    title: 'Can’t Reach the Dashboard',
    description: 'Your browser got no answer from the dashboard itself.',
    steps: (
      <>
        <li>Check your network connection, and any VPN the dashboard needs.</li>
        <li>Check that the gateway or load balancer in front of the dashboard is running.</li>
      </>
    )
  },
  'gateway-redirect': {
    title: 'Sign In Again',
    steps: (
      <>
        <li>A gateway in front of the dashboard redirected the request, usually to sign in again. Reload the page.</li>
        <li>
          If it keeps happening, the gateway may be redirecting requests to <InlineCode>/api</InlineCode>; let them
          through to the dashboard once signed in.
        </li>
      </>
    )
  },
  'service-unreachable': {
    title: 'Can’t Reach the PowerSync Service',
    description: (
      <>
        The dashboard is running, but its proxy couldn’t connect to the Service at{' '}
        <InlineCode>POWERSYNC_ADMIN_URL</InlineCode>.
      </>
    ),
    steps: (
      <>
        <li>Check that the PowerSync Service is running.</li>
        <li>
          Check that <InlineCode>POWERSYNC_ADMIN_URL</InlineCode> is the Service’s API URL as the dashboard container
          reaches it: its host name resolves there, and the port is open from it.
        </li>
        <li>
          For an <InlineCode>https</InlineCode> URL, check that the Service’s certificate is trusted. For a private
          certificate authority, set <InlineCode>POWERSYNC_ADMIN_CA_FILE</InlineCode> to its CA bundle.
        </li>
        <li>
          The dashboard container’s log says why its proxy failed, such as a refused connection or an untrusted
          certificate.
        </li>
      </>
    )
  },
  'service-timeout': {
    title: 'The PowerSync Service Didn’t Respond in Time',
    description: 'The dashboard’s proxy gave up waiting for the Service to answer.',
    steps: (
      <>
        <li>The Service may be starting, or too busy to answer. Wait a moment and try again.</li>
        <li>Check the Service’s log, and its connection to its bucket storage and source database.</li>
      </>
    )
  },
  'gateway-unavailable': {
    title: 'The PowerSync Service Is Unavailable',
    description:
      'Something between your browser and the Service answered with a gateway error. The dashboard can’t tell what, or why.',
    steps: (
      <li>Check the gateway in front of the dashboard, the dashboard container and the Service, and their logs.</li>
    )
  },
  'token-rejected': {
    title: 'The PowerSync Service Rejected the Dashboard’s Token',
    description: 'The Service is reachable, but it doesn’t accept the dashboard’s token.',
    steps: (
      <>
        <li>
          Check that the dashboard’s token (<InlineCode>POWERSYNC_ADMIN_TOKEN_FILE</InlineCode> or{' '}
          <InlineCode>POWERSYNC_ADMIN_TOKEN</InlineCode>) is one of the Service’s <InlineCode>api.tokens</InlineCode>.
        </li>
        <li>The Service reads its tokens when it starts: restart it after adding the dashboard’s.</li>
        <li>Restart the dashboard after changing its token.</li>
      </>
    )
  },
  'request-rejected': {
    title: 'The Dashboard Refused the Request',
    steps: (
      <li>
        Check that a gateway in front of the dashboard passes requests to <InlineCode>/api</InlineCode> through
        unchanged, including their path and headers.
      </li>
    )
  },
  'service-error': {
    title: 'The PowerSync Service Returned an Error',
    steps: <li>Check the Service’s log for the request that failed.</li>
  },
  'unexpected-response': {
    title: 'Unexpected Response',
    steps: (
      <>
        <li>
          Something other than the PowerSync Service may have answered, such as a gateway’s sign-in page. Reload the
          page.
        </li>
        <li>
          If it keeps happening, check that a gateway in front of the dashboard passes requests to{' '}
          <InlineCode>/api</InlineCode> through to it.
        </li>
      </>
    )
  },
  unknown: {
    title: 'Can’t Load Diagnostics',
    steps: <li>Reload the page. If it keeps happening, check the dashboard container’s and the Service’s logs.</li>
  }
};

interface ServiceUnreachableProps {
  error: Error;
  /** When the failure was last seen, in epoch milliseconds */
  checkedAt: number;
  /** How often the dashboard tries again on its own */
  retryIntervalMs: number;
  isRetrying: boolean;
  onRetry: () => void;
}

export function ServiceUnreachable({
  error,
  checkedAt,
  retryIntervalMs,
  isRetrying,
  onRetry
}: ServiceUnreachableProps) {
  const failure = findServiceRequestError(error);
  const { title, description, steps } = TROUBLESHOOTING[failure?.kind ?? 'unknown'];
  // For support requests: what the browser received, never its body.
  const reference = [failure?.status && `HTTP ${failure.status}`, failure?.code].filter(Boolean).join(' · ');

  return (
    <StatusScreen
      title={title}
      icon={<CircleAlert className="size-5 text-destructive" />}
      description={
        description ??
        failure?.message ??
        (error.message || 'The dashboard couldn’t read the PowerSync Service’s diagnostics.')
      }
      actions={
        <div className="flex items-center gap-3">
          <span className="text-xs text-foreground-lighter">
            Last checked {formatDateTime(new Date(checkedAt).toISOString(), 'HH:mm:ss')}
          </span>
          <LoadingButton variant="outline" size="sm" loading={isRetrying} loadingText="Checking…" onClick={onRetry}>
            <RefreshCw />
            Try Again
          </LoadingButton>
        </div>
      }>
      <div className="space-y-2">
        <h2 className="font-medium">Troubleshooting</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-foreground-light">{steps}</ul>
      </div>
      <p className="text-foreground-light">
        The dashboard checks again every {retryIntervalMs / 1000} seconds. See the{' '}
        <a
          className="underline hover:text-foreground"
          href={SERVICE_CONFIGURATION_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer">
          Service configuration docs
        </a>{' '}
        for <InlineCode>api.tokens</InlineCode> and the API port.
      </p>
      {reference && <p className="font-mono text-xs text-foreground-lighter">{reference}</p>}
    </StatusScreen>
  );
}
