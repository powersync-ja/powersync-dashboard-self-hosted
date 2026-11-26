import { DiagnosticsFrame } from '@powersync-dashboard/diagnostics-ui/frame';
import type { DiagnosticsSession } from './DiagnosticsSession';
import { SyncDiagnosticsToolbar } from './SyncDiagnosticsToolbar';
import { useDiagnosticsStatus } from './useDiagnosticsStatus';

interface SyncTestPanelProps {
  session: DiagnosticsSession;
  canCopyToken?: boolean;
  onDisconnect: () => void;
  searchIdentity?: (search: object) => string;
}

export function SyncTestPanel({ session, canCopyToken = false, onDisconnect, searchIdentity }: SyncTestPanelProps) {
  const { integration, options } = session;
  const status = useDiagnosticsStatus(integration);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border">
      <SyncDiagnosticsToolbar
        subject={options.subject}
        token={canCopyToken ? options.credentials.token : null}
        params={options.params}
        status={status}
        onDisconnect={onDisconnect}
        searchIdentity={searchIdentity}
      />
      <div className="min-h-0 flex-1">
        <DiagnosticsFrame integration={integration} />
      </div>
    </div>
  );
}
