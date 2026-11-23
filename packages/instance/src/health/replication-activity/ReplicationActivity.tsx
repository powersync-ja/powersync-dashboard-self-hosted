/**
 * @fileoverview When the PowerSync Service last replicated a change, from diagnostics
 * @module health/replication-activity/ReplicationActivity
 *
 * Reads the last checkpoint that carried changes, which every source database reports the same
 * way. It is activity, not health: an idle source database legitimately reads old, so there are no
 * thresholds or colours here. The Service raises its own issues when replication stalls.
 */

import { CardRowsSkeleton, EmptyData, TimestampInfo } from '@powersync-dashboard/ui';
import { useEffect, useReducer, type ReactNode } from 'react';
import { useDiagnosticsView } from '../../diagnostics/diagnostics-query';
import { DiagnosticsErrorAlert } from '../DiagnosticsErrorAlert';
import { formatElapsed } from './format-elapsed';

const NO_VALUE = '—';
const TICK_INTERVAL_MS = 5_000;

/** Re-renders on an interval, so the elapsed time keeps moving between diagnostics polls. */
function useNow(intervalMs: number) {
  const [now, refresh] = useReducer(
    () => Date.now(),
    undefined,
    () => Date.now()
  );
  useEffect(() => {
    const interval = setInterval(refresh, intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);
  return now;
}

interface ActivityRowProps {
  label: string;
  children: ReactNode;
}

/** Stacks label over value on a narrow card, side by side once there's room. */
function ActivityRow({ label, children }: ActivityRowProps) {
  return (
    <div className="flex flex-col @[17rem]:flex-row @[17rem]:items-baseline @[17rem]:justify-between @[17rem]:gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium @[17rem]:text-right @[17rem]:whitespace-nowrap">{children}</dd>
    </div>
  );
}

export interface ReplicationActivityProps {
  /** Says when data will appear, shown when no sync config is active or deploying */
  emptyDescription?: string;
}

/**
 * The replication phase and when the latest change from the source database was replicated. Reads
 * the active sync config, or the deploying one before any is active (its initial snapshot).
 */
export function ReplicationActivity({ emptyDescription }: ReplicationActivityProps) {
  const view = useDiagnosticsView();
  const now = useNow(TICK_INTERVAL_MS);

  switch (view.status) {
    case 'unavailable':
      return <EmptyData description={view.reason ?? emptyDescription} />;
    case 'loading':
      return (
        <div data-testid="replication-activity-loading">
          <CardRowsSkeleton rows={2} />
        </div>
      );
    case 'unreachable':
      // Issues explains an unreachable instance; there is nothing to show here meanwhile.
      return <EmptyData description={emptyDescription} />;
    case 'error':
      return <DiagnosticsErrorAlert error={view.error} />;
  }

  const version = view.summary.active ?? view.summary.deploying;
  if (!version) {
    return <EmptyData description={emptyDescription} />;
  }
  const { isInitialReplicationDone, lastChangeReplicatedAt } = version;

  return (
    <div className="flex flex-1 flex-col" data-testid="replication-activity">
      <dl className="@container flex flex-col gap-2 text-sm">
        <ActivityRow label="Replication">
          {isInitialReplicationDone ? 'Streaming changes' : 'Initial snapshot'}
        </ActivityRow>
        <ActivityRow label="Last Change Replicated">
          {lastChangeReplicatedAt ? `${formatElapsed(lastChangeReplicatedAt, now)} ago` : NO_VALUE}
        </ActivityRow>
        <ActivityRow label="Replicated At">
          {lastChangeReplicatedAt ? (
            <TimestampInfo utcTimestamp={lastChangeReplicatedAt} labelFormat="MMM D, HH:mm:ss" className="text-sm" />
          ) : (
            NO_VALUE
          )}
        </ActivityRow>
      </dl>
    </div>
  );
}
