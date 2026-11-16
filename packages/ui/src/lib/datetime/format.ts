/**
 * @fileoverview DateTime utility functions
 * @module lib/datetime
 */

import { dayjs } from '@/lib/dayjs';

export enum DateTimeFormats {
  FULL = 'MMM D, YYYY, HH:mm',
  FULL_SECONDS = 'MMM D, YYYY, HH:mm:ss',
  ISO_MILLI_SECONDS = 'YYYY-MM-DD HH:mm:ss.SSS',
  DATE_ONLY = 'MMM D, YYYY',
  DATE_AND_TIME = 'MMM D, HH:mm',
  DATE_AND_TIME_SECONDS = 'MMM D, HH:mm:ss'
}

/**
 * Format duration in a short format (e.g., "2d 3h 15m 30s")
 */
export function shortHumanDateDiff(start: Date, end: Date): string {
  const diff = dayjs.duration(dayjs(end).diff(dayjs(start)));

  const parts: string[] = [];

  if (diff.days()) parts.push(`${diff.days()}d`);
  if (diff.hours()) parts.push(`${diff.hours()}h`);
  if (diff.minutes()) parts.push(`${diff.minutes()}m`);
  if (diff.seconds()) parts.push(`${diff.seconds()}s`);

  return parts.join(' ') || '0s';
}

/**
 * Format an ISO date string
 */
export function formatDateTime(isoString: string, dateFormat: string = DateTimeFormats.FULL): string {
  return dayjs(isoString).format(dateFormat);
}

/**
 * Format to date string (e.g., "Dec 25, 2023")
 */
export function formatToDateString(isoString: string, dateFormat: string = DateTimeFormats.DATE_ONLY): string {
  return dayjs(isoString).format(dateFormat);
}

/**
 * Convert a timestamp to a relative time string (e.g., "1 minute ago", "3 hours ago").
 *
 * @param timestamp - Date object or timestamp in milliseconds
 * @returns Human-readable relative time string
 *
 * @example
 * ```ts
 * relativeTimeAgo(new Date(Date.now() - 60000)); // => "1 minute ago"
 * relativeTimeAgo(new Date(Date.now() - 3600000)); // => "1 hour ago"
 * ```
 */
export function relativeTimeAgo(timestamp: Date | number): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const now = Date.now();
  const duration = now - date.getTime();

  // If less than 5 seconds, show "just now"
  if (duration < 5000) {
    return 'just now';
  }

  return dayjs(date).fromNow();
}

/**
 * Convert a micro timestamp from number/string to iso timestamp
 */
export const unixMicroToIsoTimestamp = (unix: string | number): string => {
  return dayjs.unix(Number(unix) / 1000).toISOString();
};

export const isUnixMicro = (unix: string | number): boolean => {
  const digitLength = String(unix).length === 16;
  const isNum = !Number.isNaN(Number(unix));
  return isNum && digitLength;
};
