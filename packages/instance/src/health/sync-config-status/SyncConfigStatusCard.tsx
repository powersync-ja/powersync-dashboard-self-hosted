import { Card, CardContent } from '@powersync-dashboard/ui';
import { ArrowUpDown, Layers2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SyncConfigStatusInfo } from '../../diagnostics/diagnostics.types';
import { SyncConfigState } from '../../sync-config/sync-config-state';
import { SyncConfigStatusBadge } from './SyncConfigStatusBadge';

export type SyncConfigVersionType = 'active' | 'deploying';

/** One sync config version shown on the status tile, handed to the app's render props. */
export interface SyncConfigVersion {
  type: SyncConfigVersionType;
  /** The deploying version when present, otherwise the active version */
  isLatest: boolean;
  /** `v<version>`, or a dash when the version is unknown */
  label: string;
  status: SyncConfigStatusInfo;
}

export interface SyncConfigVersionRenderers {
  /** Renders the version label, e.g. as a link to the app's sync config page */
  renderVersion?: (version: SyncConfigVersion) => ReactNode;
  /** Renders the version hash, e.g. as a link to the app's replication logs */
  renderVersionHash?: (version: SyncConfigVersion) => ReactNode;
}

interface SyncConfigStatusCardProps extends SyncConfigVersionRenderers {
  type: SyncConfigVersionType;
  isLatest: boolean;
  status: SyncConfigStatusInfo;
}

const getBadges = (type: SyncConfigVersionType, status: SyncConfigStatusInfo) => {
  const base = type === 'deploying' ? SyncConfigState.PROCESSING : SyncConfigState.ACTIVE;
  if (status.errors.length === 0) {
    return [base];
  }
  return [status.allWarnings ? SyncConfigState.WARNING : SyncConfigState.ERROR, base];
};

export function SyncConfigStatusCard({
  type,
  isLatest,
  status,
  renderVersion,
  renderVersionHash
}: SyncConfigStatusCardProps) {
  const version: SyncConfigVersion = { type, isLatest, status, label: status.version ? `v${status.version}` : '—' };

  return (
    <Card density="compact" data-testid="sync-config-status-card">
      <CardContent className={'flex flex-col gap-1'}>
        <div className={'flex items-center justify-between gap-2'}>
          <div className={'flex items-center gap-1'}>
            <ArrowUpDown className={'size-4 text-muted-foreground'} />
            {renderVersion?.(version) ?? <span className={'font-medium'}>{version.label}</span>}
          </div>

          <div className={'flex items-center gap-1'}>
            {getBadges(type, status).map((badge) => (
              <SyncConfigStatusBadge key={`status-${badge}`} status={badge} />
            ))}
          </div>
        </div>

        {status.versionHash && status.name && (
          <div className={'flex items-center gap-1'}>
            <Layers2 className={'size-3.5 text-muted-foreground'} />
            {renderVersionHash?.(version) ?? <span className={'font-mono text-sm'}>{status.versionHash}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
