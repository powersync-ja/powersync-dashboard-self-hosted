/**
 * @fileoverview Why a setup step's file isn't ready, shown beside the step
 * @module client-sdk-setup/ClientSdkStepStatus
 */

import { cn, Tooltip, TooltipContent, TooltipTrigger } from '@powersync-dashboard/ui';
import { CircleAlert, Info, Loader2 } from 'lucide-react';
import type { ReactElement } from 'react';

export type ClientSdkStepState =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: string }
  | { status: 'error'; message: string }
  | { status: 'ready' };

interface ClientSdkStepStatusProps {
  status: ClientSdkStepState;
  loadingText?: string;
  errorText: string;
}

/** Nothing once the file is ready; otherwise a short label, with the reason in a tooltip. */
export function ClientSdkStepStatus({ status, loadingText, errorText }: ClientSdkStepStatusProps): ReactElement | null {
  if (status.status === 'ready') {
    return null;
  }
  if (status.status === 'loading') {
    return loadingText ? (
      <span className="inline-flex items-center gap-1 ml-2 text-muted-foreground" role="status">
        <Loader2 className="size-3.5 animate-spin" />
        <span className="text-xs">{loadingText}</span>
      </span>
    ) : null;
  }

  const isError = status.status === 'error';
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn('inline-flex items-center gap-1 ml-2', isError ? 'text-destructive' : 'text-muted-foreground')}
          tabIndex={0}>
          {isError ? <CircleAlert className="size-3.5" /> : <Info className="size-3.5" />}
          <span className="text-xs">{isError ? errorText : 'Unavailable'}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{isError ? status.message : status.reason}</TooltipContent>
    </Tooltip>
  );
}
