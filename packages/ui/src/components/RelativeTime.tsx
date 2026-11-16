/**
 * @fileoverview Component that displays relative time and auto-refreshes
 * @module components/RelativeTime
 */

import { useEffect, useReducer } from 'react';
import { useDatetime } from '@/hooks/useDatetime';

export interface RelativeTimeProps {
  /**
   * The timestamp to display relative time for
   */
  timestamp: Date | number | string;

  /**
   * Refresh interval in milliseconds
   * @default 10000 (10 seconds)
   */
  refreshInterval?: number;

  /**
   * Optional className for styling
   */
  className?: string;
}

/**
 * Component that displays relative time and refreshes at a configurable interval.
 *
 * @example
 * ```tsx
 * // Refresh every 10 seconds (default)
 * <RelativeTime timestamp={draft.updated_at} />
 *
 * // Custom refresh interval (5 seconds)
 * <RelativeTime timestamp={draft.updated_at} refreshInterval={5000} />
 *
 * // With custom styling
 * <RelativeTime
 *   timestamp={draft.updated_at}
 *   className="text-sm text-muted-foreground"
 * />
 * ```
 */
export function RelativeTime({ timestamp, refreshInterval = 10000, className }: RelativeTimeProps) {
  const { getRelativeTime } = useDatetime();
  const [, triggerRefresh] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    const interval = setInterval(() => {
      triggerRefresh();
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [refreshInterval]);

  // Convert string timestamps to Date objects
  const dateTimestamp = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;

  return <span className={className}>{getRelativeTime(dateTimestamp)}</span>;
}
