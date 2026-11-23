/**
 * @fileoverview InfoTooltip component: an info icon that reveals extra context on hover or focus.
 * @module components/InfoTooltip
 */

import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';

export interface InfoTooltipProps {
  /** Tooltip content. */
  children: ReactNode;
  /** Accessible name for the icon button, e.g. `About Replication Slot Failover`. */
  label?: string;
}

/**
 * An info icon button that shows `children` in a tooltip. Needs a `TooltipProvider` ancestor.
 */
export function InfoTooltip({ children, label = 'More information' }: InfoTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger type="button" aria-label={label} className="text-muted-foreground">
        <Info className="size-4" />
      </TooltipTrigger>
      <TooltipContent className="max-w-75">{children}</TooltipContent>
    </Tooltip>
  );
}
