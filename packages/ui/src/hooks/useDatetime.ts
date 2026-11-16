/**
 * @fileoverview React hook for datetime utility functions
 * @module hooks/useDatetime
 */

import { useCallback } from 'react';
import { formatDateTime, shortHumanDateDiff, relativeTimeAgo } from '@/lib/datetime/format';
import { dayjs } from '@/lib/dayjs';

/**
 * Parameters for calculating date difference.
 */
export interface DateDiffParams {
  start: Date;
  end: Date;
}

/**
 * Hook providing datetime utility functions.
 *
 * Encapsulates datetime formatting and calculation utilities in a React hook
 * to provide consistent behavior and potential for future state management
 * or performance optimizations.
 *
 * @returns Object containing datetime utility functions
 *
 * @example
 * ```tsx
 * function OperationItem({ operation }: { operation: Operation }) {
 *   const { formatDateTime, calculateDateDiff } = useDatetime();
 *
 *   const formattedDate = formatDateTime(operation.started_at);
 *   const duration = calculateDateDiff({
 *     start: new Date(operation.started_at),
 *     end: new Date(operation.finished_at)
 *   });
 *
 *   return (
 *     <div>
 *       <span>Started: {formattedDate}</span>
 *       <span>Duration: {duration}</span>
 *     </div>
 *   );
 * }
 * ```
 */
export function useDatetime() {
  /**
   * Calculate human-readable difference between two dates.
   *
   * @param params - Object containing start and end dates
   * @returns Short human-readable duration string (e.g., "1d 2h 30m")
   */
  const calculateDateDiff = useCallback(({ start, end }: DateDiffParams) => {
    return shortHumanDateDiff(start, end);
  }, []);

  /**
   * Convert a timestamp to a relative time string.
   *
   * @param timestamp - Date object or timestamp in milliseconds
   * @returns Human-readable relative time string (e.g., "1 minute ago", "3 hours ago")
   */
  const getRelativeTime = useCallback((timestamp: Date | number) => {
    return relativeTimeAgo(timestamp);
  }, []);

  return {
    formatISODate: (date: Date) => dayjs(date).toISOString(),
    formatDateTime: formatDateTime,
    calculateDateDiff,
    getRelativeTime
  };
}
