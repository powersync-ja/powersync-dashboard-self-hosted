/**
 * @fileoverview Shared tile for the Instance Health grid
 * @module components/HealthCard
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/shadcn/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/shadcn/tooltip';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';

interface HealthCardProps {
  /** Tile title, in Title Case */
  title: string;
  /** Explains what the tile shows, in sentence case, shown in a tooltip beside the title */
  tooltip: ReactNode;
  children: ReactNode;
}

/**
 * One tile in the Instance Health grid. The content area fills the tile, so a chart, a scrolling
 * list, and an empty state all take up the same space and every tile reads the same.
 */
export function HealthCard({ title, tooltip, children }: HealthCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base font-medium">{title}</CardTitle>
        <Tooltip>
          <TooltipTrigger>
            <Info className="size-4 text-ring" />
          </TooltipTrigger>
          <TooltipContent>
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </CardHeader>
      {/* min-h-0 lets scrolling content shrink to the tile instead of overflowing it. */}
      <CardContent className="flex min-h-0 flex-1 flex-col">{children}</CardContent>
    </Card>
  );
}
