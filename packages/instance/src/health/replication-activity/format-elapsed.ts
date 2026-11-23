/**
 * @fileoverview Elapsed time as its two largest units
 * @module health/replication-activity/format-elapsed
 */

const UNITS = [
  { suffix: 'd', seconds: 86_400 },
  { suffix: 'h', seconds: 3_600 },
  { suffix: 'm', seconds: 60 },
  { suffix: 's', seconds: 1 }
];

/**
 * The time from `since` to `now` as its two largest units, e.g. `8s`, `4m 10s`, `3h 12m`, `9d 2h`.
 * A time in the future, from clock skew between the Service and the browser, reads as `0s`.
 */
export function formatElapsed(since: string, now: number): string {
  let remaining = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1_000));
  const parts: string[] = [];
  for (const unit of UNITS) {
    const count = Math.floor(remaining / unit.seconds);
    remaining -= count * unit.seconds;
    if (parts.length > 0 || count > 0 || unit.seconds === 1) {
      parts.push(`${count}${unit.suffix}`);
    }
    if (parts.length === 2) {
      break;
    }
  }
  return parts.join(' ');
}
