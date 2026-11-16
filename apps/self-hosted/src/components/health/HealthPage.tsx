/**
 * @fileoverview The Self-hosted Dashboard's Health page
 * @module components/health/HealthPage
 *
 * A current diagnostics snapshot, laid out like Cloud's Health page: cards only, no page title. No
 * charts or onboarding: those need Cloud's data.
 */

import {
  DatabaseConnectionDetails,
  DiagnosticsIssues,
  ReplicationLag,
  SyncConfigStatus,
  syncConfigTerm,
  useSyncConfigFormat
} from '@powersync-dashboard/instance';
import { HealthCard } from '@powersync-dashboard/ui';
import { Link } from '@tanstack/react-router';

export function HealthPage() {
  const syncConfigFormat = useSyncConfigFormat();
  const term = syncConfigTerm(syncConfigFormat);

  return (
    <div className="flex min-h-full flex-1 flex-col gap-6 bg-background p-6">
      <HealthCard title="Issues" tooltip="Errors and warnings the PowerSync Service reports.">
        <DiagnosticsIssues />
      </HealthCard>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <HealthCard title="Source Database Connection" tooltip="The source database PowerSync replicates data from.">
          <DatabaseConnectionDetails />
        </HealthCard>
        <HealthCard
          title="Sync Config Status"
          tooltip={`Each deploy or reprocess creates a new version. While a new version processes, the previous one stays active for clients.`}>
          <SyncConfigStatus
            emptyDescription={`Data will appear here once ${term} are deployed`}
            renderVersion={(version) =>
              version.isLatest ? (
                <Link to="/instance/sync-streams" className="font-medium hover:text-foreground hover:underline">
                  {version.label}
                </Link>
              ) : undefined
            }
          />
        </HealthCard>
        <HealthCard
          title="Replication Lag"
          tooltip="How far the PowerSync Service is behind the source database: the bytes of its log (Postgres WAL or MySQL binlog) not yet replicated.">
          <ReplicationLag emptyDescription={`Data will appear here once ${term} are active`} />
        </HealthCard>
      </div>
    </div>
  );
}
