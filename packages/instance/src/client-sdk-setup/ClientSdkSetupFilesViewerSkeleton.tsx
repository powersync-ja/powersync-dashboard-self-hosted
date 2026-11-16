/**
 * @fileoverview Placeholder for the setup files viewer, kept apart from it so it loads without Monaco
 * @module client-sdk-setup/ClientSdkSetupFilesViewerSkeleton
 */

import { cn, Skeleton } from '@powersync-dashboard/ui';

interface ClientSdkSetupFilesViewerSkeletonProps {
  /** Stretch to the height the parent leaves, as the viewer does on the Client SDK Setup page */
  shouldFillHeight?: boolean;
}

/**
 * Stands in for `ClientSdkSetupFilesViewer` while its files are generated, or while an app loads
 * its chunk: the bordered frame, the file tabs and copy button, and ragged lines of code.
 */
export function ClientSdkSetupFilesViewerSkeleton({
  shouldFillHeight = false
}: ClientSdkSetupFilesViewerSkeletonProps) {
  return (
    <div className={cn('flex flex-col rounded-md border overflow-hidden bg-background', shouldFillHeight && 'flex-1')}>
      <div className="border-b bg-muted/40 px-3 py-1 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Skeleton className="my-2.5 mx-4 h-3.5 w-16" />
          <Skeleton className="my-2.5 mx-4 h-3.5 w-36" />
        </div>
        <Skeleton className="size-6" />
      </div>
      {/* Sized like the viewer: filling the page, or in a drawer up to 400px, capped by what the viewport leaves. */}
      <div
        className={cn(
          'flex flex-col gap-2.5 p-4 overflow-hidden',
          shouldFillHeight ? 'flex-1 min-h-80' : 'h-[min(400px,calc(100svh-26rem))] min-h-45'
        )}>
        {CODE_LINES.map(({ id, width }) => (
          <Skeleton key={id} className="h-3.5 shrink-0" style={{ width }} />
        ))}
      </div>
    </div>
  );
}

// Ragged widths so the placeholder reads as code rather than a block of bars.
const CODE_LINES = ['70%', '85%', '0%', '35%', '10%', '45%', '30%', '25%', '30%', '10%', '25%', '5%', '0%', '35%'].map(
  (width, line) => ({ id: `line-${line + 1}`, width })
);
