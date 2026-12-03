/**
 * @fileoverview InfoTooltip component: an info icon that reveals extra context on hover or focus.
 * @module components/InfoTooltip
 */

import { ExternalLink, Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';

export interface InfoTooltipProps {
  /** Tooltip content. */
  children: ReactNode;
  /** Accessible name for the icon button, e.g. `About Replication Slot Failover`. */
  label?: string;
  /** Docs on the subject, linked as "Learn more" after the content. */
  docsUrl?: string;
}

/**
 * An info icon button that shows `children` in a tooltip, and a link to the docs when given one.
 * Needs a `TooltipProvider` ancestor.
 */
export function InfoTooltip({ children, label = 'More information', docsUrl }: InfoTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger type="button" aria-label={label} className="text-muted-foreground">
        <Info className="size-4" />
      </TooltipTrigger>
      {/*
        Lines run the full width rather than balanced. Inline code takes the tooltip's inverted colors,
        a size below its text, as monospace reads larger.
      */}
      <TooltipContent className="max-w-75 text-wrap [&_code]:bg-background/15 [&_code]:py-0 [&_code]:text-[0.6875rem] [&_code]:text-current">
        {children}
        {docsUrl && (
          // Learn more stays on a line with the last word, held by a no-break space, rather than wrapping alone.
          <span className="whitespace-nowrap">
            {'\u00A0'}
            <a
              href={docsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-2">
              Learn more <ExternalLink className="size-3" />
            </a>
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
