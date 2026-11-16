import React from 'react';
import { SyncConfigState } from '../../sync-config/sync-config-state';
import { Badge, cn } from '@powersync-dashboard/ui';

export interface SyncConfigStatusBadgeProps {
  status: SyncConfigState;
}

export const SyncConfigStatusBadge: React.FC<SyncConfigStatusBadgeProps> = ({ status }) => {
  return <Badge className={cn('capitalize', getStatusStyles(status))}>{status}</Badge>;
};

const getStatusStyles = (status: SyncConfigState) => {
  switch (status) {
    case SyncConfigState.ACTIVE:
      return 'bg-success text-success-foreground';
    case SyncConfigState.PROCESSING:
      return 'bg-processing text-processing-foreground';
    case SyncConfigState.WARNING:
      return 'bg-warning text-warning-foreground';
    case SyncConfigState.ERROR:
      return 'bg-destructive text-destructive-foreground';
    default:
      return '';
  }
};
