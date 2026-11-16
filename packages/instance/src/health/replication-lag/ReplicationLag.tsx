/**
 * @fileoverview The current replication lag, from diagnostics
 * @module health/replication-lag/ReplicationLag
 *
 * One current value, not a history: the Service reports how far the active sync config's
 * replication is behind its source database, in bytes of that database's log.
 */

import { CardRowsSkeleton, EmptyData, formatBytes } from '@powersync-dashboard/ui';
import { useDiagnosticsView } from '../../diagnostics/diagnostics-query';
import { DiagnosticsErrorAlert } from '../DiagnosticsErrorAlert';

/** The Service reports none for MongoDB or SQL Server, or when it can't read the source database. */
const NOT_REPORTED_DESCRIPTION =
  'The PowerSync Service reports replication lag only for Postgres and MySQL source databases it can reach';

export interface ReplicationLagProps {
  /** Says when data will appear, shown when no sync config is active */
  emptyDescription?: string;
}

/** How far the active sync config's replication is behind the source database, in readable units. */
export function ReplicationLag({ emptyDescription }: ReplicationLagProps) {
  const view = useDiagnosticsView();

  switch (view.status) {
    case 'unavailable':
      return <EmptyData description={view.reason ?? emptyDescription} />;
    case 'loading':
      return (
        <div data-testid="replication-lag-loading">
          <CardRowsSkeleton rows={1} />
        </div>
      );
    case 'unreachable':
      // Issues explains an unreachable instance; there is nothing to show here meanwhile.
      return <EmptyData description={emptyDescription} />;
    case 'error':
      return <DiagnosticsErrorAlert error={view.error} />;
  }

  const { active } = view.summary;
  if (!active) {
    return <EmptyData description={emptyDescription} />;
  }
  const lagBytes = active.replicationLagBytes;
  if (lagBytes === undefined) {
    return <EmptyData description={NOT_REPORTED_DESCRIPTION} />;
  }

  return (
    <div className="@container flex flex-1 flex-col items-center justify-center" data-testid="replication-lag">
      <span className="text-center text-3xl font-semibold tabular-nums @[12rem]:text-4xl">{formatBytes(lagBytes)}</span>
    </div>
  );
}
