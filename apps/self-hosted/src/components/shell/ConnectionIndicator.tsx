import { InstanceUnreachableError, useDiagnosticsQuery } from '@powersync-dashboard/instance';
import { cn } from '@powersync-dashboard/ui';

interface Indication {
  label: string;
  dotClassName: string;
}

/** Whether the Service answers through the proxy, and whether it reaches its source database. */
export function ConnectionIndicator() {
  const { data, error, isPending } = useDiagnosticsQuery();

  const indicate = (): Indication => {
    if (isPending) {
      return { label: 'Checking', dotClassName: 'bg-muted' };
    }
    if (error) {
      const label = error instanceof InstanceUnreachableError ? 'Service Unreachable' : 'Service Error';
      return { label, dotClassName: 'bg-destructive' };
    }
    const hasDisconnectedDatabase = data?.databaseConnections.some((connection) => !connection.isConnected) ?? false;
    if (hasDisconnectedDatabase) {
      return { label: 'Database Disconnected', dotClassName: 'bg-warning' };
    }
    return { label: 'Connected', dotClassName: 'bg-success' };
  };
  const { label, dotClassName } = indicate();

  return (
    <span className="flex items-center gap-1.5 px-2 text-xs text-foreground-light" role="status">
      <span className={cn('size-2 rounded-full', dotClassName)} />
      {label}
    </span>
  );
}
