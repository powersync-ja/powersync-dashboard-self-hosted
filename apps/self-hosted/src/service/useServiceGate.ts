/**
 * @fileoverview Whether the app can run against the PowerSync Service, from its diagnostics
 * @module service/useServiceGate
 */

import { diagnosticsSnapshotQueryOptions } from '@powersync-dashboard/instance';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSelfHostedServices } from './SelfHostedServices';
import { assessService, type ServiceAssessment, type ServiceCompatibility } from './service-status';

/** How often a Service that can't be read is tried again */
export const SERVICE_RETRY_INTERVAL_MS = 15_000;
const UNSUPPORTED_RECHECK_INTERVAL_MS = 60_000;

interface Retrying {
  isRetrying: boolean;
  retry: () => void;
}

export type ServiceGate =
  /** Until the Service answers or fails for the first time */
  | { state: 'connecting' }
  /** Diagnostics can't be read; `failure` stays while the dashboard checks again */
  | ({ state: 'unreachable'; failure: Error; checkedAt: number } & Retrying)
  /** Below the Minimum Service Version, and the operator doesn't skip the check */
  | ({ state: 'unsupported'; compatibility: Extract<ServiceCompatibility, { status: 'unsupported' }> } & Retrying)
  /** The app runs. A later failed read keeps the last snapshot and reports `refreshError`. */
  | { state: 'connected'; assessment: ServiceAssessment; refreshError: Error | null };

/**
 * Reads diagnostics on every page and decides what the whole app shows. Each answer restarts every
 * reader's interval together, so the Service still gets one request per interval.
 */
export function useServiceGate(): ServiceGate {
  const { instance, skipServiceVersionCheck } = useSelfHostedServices();
  const assessmentOptions = { shouldSkipVersionCheck: skipServiceVersionCheck };
  const snapshotOptions = diagnosticsSnapshotQueryOptions(instance);
  // Until the Service has answered once, the next interval is the retry: retrying straight away
  // would only keep the troubleshooting off screen longer.
  const [hasAnswered, setHasAnswered] = useState(false);
  const {
    data: diagnostics,
    error,
    errorUpdatedAt,
    isFetching,
    refetch
  } = useQuery({
    ...snapshotOptions,
    refetchInterval: (query) => {
      const { data } = query.state;
      if (data === undefined) {
        return SERVICE_RETRY_INTERVAL_MS;
      }
      if (!assessService(data, assessmentOptions).canRun) {
        return UNSUPPORTED_RECHECK_INTERVAL_MS;
      }
      return typeof snapshotOptions.refetchInterval === 'function' ? snapshotOptions.refetchInterval(query) : false;
    },
    ...(!hasAnswered && { retry: false })
  });

  // A query without data goes back to pending, its error cleared, each time it is fetched again.
  // Keep the last failure so its troubleshooting stays on screen while the dashboard checks again.
  const [lastFailure, setLastFailure] = useState<Error | null>(null);
  if (!diagnostics && error && error !== lastFailure) {
    setLastFailure(error);
  }
  if (diagnostics && !hasAnswered) {
    setHasAnswered(true);
  }

  const retry = () => {
    void refetch();
  };

  if (!diagnostics) {
    if (!lastFailure) {
      return { state: 'connecting' };
    }
    return { state: 'unreachable', failure: lastFailure, checkedAt: errorUpdatedAt, isRetrying: isFetching, retry };
  }
  const assessment = assessService(diagnostics, assessmentOptions);
  if (!assessment.canRun && assessment.compatibility.status === 'unsupported') {
    return { state: 'unsupported', compatibility: assessment.compatibility, isRetrying: isFetching, retry };
  }
  return { state: 'connected', assessment, refreshError: error };
}
