import { Badge, Button, CopyButton, Spinner } from '@powersync-dashboard/ui';
import type { SyncState } from '@powersync/diagnostics/agent';
import { Unplug } from 'lucide-react';
import { LeaveSyncDiagnosticsDialog } from './LeaveSyncDiagnosticsDialog';

interface SyncDiagnosticsToolbarProps {
  subject: string;
  searchIdentity?: (search: object) => string;
  /** The development token the client connected with. */
  token: string | null;
  /** The connection parameters it sent, if any. */
  params: Record<string, unknown> | undefined;
  status: SyncState | null;
  onDisconnect: () => void;
}

interface ConnectionBadgeProps {
  status: SyncState | null;
}

function ConnectionBadge({ status }: ConnectionBadgeProps) {
  if (!status || status.connecting) {
    return (
      <Badge variant="secondary">
        <Spinner className="size-3" aria-hidden="true" />
        Connecting
      </Badge>
    );
  }
  if (status.connected) {
    return <Badge className="bg-success text-success-foreground">{status.downloading ? 'Syncing' : 'Connected'}</Badge>;
  }
  return <Badge variant="outline">Disconnected</Badge>;
}

/**
 * The thin bar heading the DevTools panel while a client is connected: its state, who it syncs as, what
 * it sent on connect, and a button to copy its token, so the DevTools below get the room. While it shows,
 * leaving the page asks first, since that disconnects the client.
 */
export function SyncDiagnosticsToolbar({
  subject,
  token,
  params,
  status,
  onDisconnect,
  searchIdentity
}: SyncDiagnosticsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-sidebar px-3 py-1.5 text-xs text-sidebar-foreground">
      <ConnectionBadge status={status} />
      <dl className="flex min-w-0 flex-1 items-center gap-x-3">
        <div className="flex shrink-0 items-center gap-1">
          <dt className="text-muted-foreground">User ID</dt>
          <dd className="font-medium">{subject}</dd>
        </div>
        {params && (
          <div className="flex min-w-0 items-center gap-1">
            <dt className="text-muted-foreground">Parameters</dt>
            <dd className="truncate font-mono">{JSON.stringify(params)}</dd>
          </div>
        )}
      </dl>
      <div className="ml-auto flex items-center gap-1">
        {token && <CopyButton text={token} iconOnly tooltip="Copy Token" variant="ghost" size="icon-xs" />}
        <Button variant="ghost" size="xs" onClick={onDisconnect}>
          <Unplug />
          Disconnect
        </Button>
        <LeaveSyncDiagnosticsDialog subject={subject} searchIdentity={searchIdentity} />
      </div>
    </div>
  );
}
