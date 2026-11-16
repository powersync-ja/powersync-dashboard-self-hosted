/**
 * @fileoverview Skeletons shaped like the content they stand in for
 * @module components/loaders/ContentSkeletons
 */

import { Skeleton } from '@/components/shadcn/skeleton';
import { cn } from '@/lib/utils';

interface TableSkeletonProps {
  /** Body rows to draw, not counting the header */
  rows?: number;
  columns?: number;
  className?: string;
}

/** Placeholder for a table, so the header and rows land roughly where the real ones will. */
export function TableSkeleton({ rows = 4, columns = 3, className }: TableSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex gap-4">
        {Array.from({ length: columns }, (_, column) => (
          <Skeleton key={column} className="h-4 w-24" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-4">
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className="h-5 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

interface FormSkeletonProps {
  /** Label and input pairs to draw */
  fields?: number;
  className?: string;
}

/** Placeholder for a form, drawn as label and input pairs. */
export function FormSkeleton({ fields = 3, className }: FormSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-6', className)}>
      {Array.from({ length: fields }, (_, field) => (
        <div key={field} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder that fills its container, for charts and editors that size to the space they are given. */
export function BlockSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('h-full min-h-24 w-full', className)} />;
}

interface CardRowsSkeletonProps {
  rows?: number;
  className?: string;
}

/** Placeholder for a stack of cards, such as a list of issues or endpoints. */
export function CardRowsSkeleton({ rows = 3, className }: CardRowsSkeletonProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} className="h-14 w-full rounded-lg" />
      ))}
    </div>
  );
}
