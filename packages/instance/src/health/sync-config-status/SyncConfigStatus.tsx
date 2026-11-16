import { CardRowsSkeleton, EmptyData } from '@powersync-dashboard/ui';
import { useDiagnosticsView } from '../../diagnostics/diagnostics-query';
import { DiagnosticsErrorAlert } from '../DiagnosticsErrorAlert';
import { SyncConfigStatusCard, type SyncConfigVersionRenderers } from './SyncConfigStatusCard';

export interface SyncConfigStatusProps extends SyncConfigVersionRenderers {
  /** Says when data will appear, shown when no sync config is active or deploying */
  emptyDescription?: string;
}

/** The active and deploying sync config versions, with their replication state. */
export function SyncConfigStatus({ emptyDescription, ...renderers }: SyncConfigStatusProps) {
  const view = useDiagnosticsView();

  switch (view.status) {
    case 'unavailable':
      return <EmptyData description={view.reason ?? emptyDescription} />;
    case 'loading':
      return (
        <div data-testid="sync-config-status-loading">
          <CardRowsSkeleton rows={2} />
        </div>
      );
    case 'unreachable':
      // While the instance is unreachable there is genuinely no status to show; Issues explains why.
      return <EmptyData description={emptyDescription} />;
    case 'error':
      return <DiagnosticsErrorAlert error={view.error} />;
  }

  const summary = view.summary;
  if (!summary.deploying && !summary.active) {
    return <EmptyData description={emptyDescription} />;
  }

  const hasDeployingVersion = !!summary.deploying?.name;

  return (
    <div className="flex flex-col gap-2 w-full">
      {summary.deploying?.name && (
        <SyncConfigStatusCard type={'deploying'} isLatest={true} status={summary.deploying} {...renderers} />
      )}
      {summary.active && (
        <SyncConfigStatusCard type={'active'} isLatest={!hasDeployingVersion} status={summary.active} {...renderers} />
      )}
    </div>
  );
}
