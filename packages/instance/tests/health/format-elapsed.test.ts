import { describe, expect, it } from 'vitest';
import { formatElapsed } from '../../src/health/replication-activity/format-elapsed';

const NOW = Date.parse('2026-06-15T12:00:00.000Z');
const before = (seconds: number) => new Date(NOW - seconds * 1_000).toISOString();

describe('formatElapsed', () => {
  it.each([
    [0, '0s'],
    [8, '8s'],
    [60, '1m 0s'],
    [4 * 60 + 10, '4m 10s'],
    [3_600, '1h 0m'],
    [3 * 3_600 + 12 * 60 + 59, '3h 12m'],
    [9 * 86_400 + 2 * 3_600 + 5 * 60, '9d 2h'],
    [400 * 86_400, '400d 0h']
  ])('shows %i seconds as %s', (seconds, expected) => {
    expect(formatElapsed(before(seconds), NOW)).toBe(expected);
  });

  it('shows a time in the future, from clock skew, as 0s', () => {
    expect(formatElapsed(before(-30), NOW)).toBe('0s');
  });
});
