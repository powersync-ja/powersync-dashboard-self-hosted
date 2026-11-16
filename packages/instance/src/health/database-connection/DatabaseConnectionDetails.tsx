/**
 * @fileoverview The read-only Database Connection details, from diagnostics
 * @module health/database-connection/DatabaseConnectionDetails
 */

import { Badge, Card, CardContent, CardRowsSkeleton, cn, EmptyData } from '@powersync-dashboard/ui';
import { Database } from 'lucide-react';
import { useDiagnosticsView } from '../../diagnostics/diagnostics-query';
import { DiagnosticsErrorAlert } from '../DiagnosticsErrorAlert';
import type { DatabaseConnectionInfo } from '../../diagnostics/database-connection';

const NO_VALUE = '—';

interface DetailProps {
  label: string;
  value?: string;
}

function Detail({ label, value }: DetailProps) {
  return (
    <>
      <dt className="text-foreground-light">{label}</dt>
      <dd className="min-w-0 truncate font-mono" title={value}>
        {value || NO_VALUE}
      </dd>
    </>
  );
}

interface DatabaseConnectionRowProps {
  connection: DatabaseConnectionInfo;
}

function DatabaseConnectionRow({ connection }: DatabaseConnectionRowProps) {
  return (
    <Card density="compact" data-testid="database-connection">
      <CardContent className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Database className="size-4 text-foreground-lighter" />
            <span className="font-medium">{connection.type}</span>
          </div>
          <Badge
            className={cn(
              connection.isConnected
                ? 'bg-success text-success-foreground'
                : 'bg-destructive text-destructive-foreground'
            )}>
            {connection.isConnected ? 'Connected' : 'Not Connected'}
          </Badge>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <Detail label="Host" value={connection.hosts.join(', ')} />
          <Detail label="Port" value={connection.ports.join(', ')} />
          <Detail label="Database" value={connection.database} />
        </dl>
      </CardContent>
    </Card>
  );
}

/**
 * The instance's source database connections as diagnostics report them: type, host, port,
 * database and whether the instance is connected. Read-only; the URI and any credentials in it are
 * never shown.
 */
export function DatabaseConnectionDetails() {
  const view = useDiagnosticsView();

  switch (view.status) {
    case 'unavailable':
      return <EmptyData description={view.reason} />;
    case 'loading':
      return (
        <div data-testid="database-connection-loading">
          <CardRowsSkeleton rows={1} />
        </div>
      );
    case 'unreachable':
      // Issues explains an unreachable instance; there is nothing to show here meanwhile.
      return <EmptyData />;
    case 'error':
      return <DiagnosticsErrorAlert error={view.error} />;
  }

  const summary = view.summary;
  if (summary.databaseConnections.length === 0) {
    return <EmptyData description="No source database connection is configured" />;
  }

  return (
    <div className="flex w-full flex-col gap-2">
      {summary.databaseConnections.map((connection) => (
        <DatabaseConnectionRow key={connection.id} connection={connection} />
      ))}
    </div>
  );
}
