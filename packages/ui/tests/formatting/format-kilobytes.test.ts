import { describe, expect, it } from 'vitest';
import { formatBytes, formatKilobytes } from '@/lib/numbers';

/**
 * Test suite for the formatKilobytes data-size formatter.
 *
 * Regression tests for powersync-ja/powersync-dashboard#194: metrics charts
 * rendered raw kilobyte values (e.g. "344,076,728.84 KB") instead of
 * auto-scaling to a readable unit. Sizes use metric (decimal) multipliers —
 * 1 MB = 1,000 KB, 1 GB = 1,000,000 KB — never 1024-based (GiB) units.
 */
describe('formatKilobytes', () => {
  /**
   * Tests that values below one megabyte stay in kilobytes.
   *
   * Verifies:
   * - Zero renders as "0 KB"
   * - Fractional and sub-threshold values keep the KB unit
   * - Values are rounded to at most two decimals
   */
  it('should format values below 1,000 KB as kilobytes', () => {
    expect(formatKilobytes(0)).toBe('0 KB');
    expect(formatKilobytes(0.5)).toBe('0.5 KB');
    expect(formatKilobytes(999)).toBe('999 KB');
    expect(formatKilobytes(999.999)).toBe('1,000 KB');
  });

  /**
   * Tests scaling into megabytes at the metric threshold.
   *
   * Verifies:
   * - Exactly 1,000 KB becomes "1 MB"
   * - Intermediate values round to two decimals
   */
  it('should format values from 1,000 KB as megabytes', () => {
    expect(formatKilobytes(1_000)).toBe('1 MB');
    expect(formatKilobytes(12_345)).toBe('12.35 MB');
    expect(formatKilobytes(999_994)).toBe('999.99 MB');
  });

  /**
   * Tests scaling into gigabytes at the metric threshold.
   *
   * Verifies:
   * - The example from issue #194: 40,000,000 KB reads as "40 GB"
   * - The screenshot value 344,076,728.84 KB reads as "344.08 GB"
   */
  it('should format values from 1,000,000 KB as gigabytes', () => {
    expect(formatKilobytes(1_000_000)).toBe('1 GB');
    expect(formatKilobytes(40_000_000)).toBe('40 GB');
    expect(formatKilobytes(344_076_728.84)).toBe('344.08 GB');
  });

  /**
   * Tests scaling into terabytes, the largest supported unit.
   *
   * Verifies:
   * - Exactly 1,000,000,000 KB becomes "1 TB"
   * - Values beyond 1,000 TB keep the TB unit with thousands separators
   */
  it('should format values from 1,000,000,000 KB as terabytes', () => {
    expect(formatKilobytes(1_000_000_000)).toBe('1 TB');
    expect(formatKilobytes(1_234_567_890_000)).toBe('1,234.57 TB');
  });
});

describe('formatBytes', () => {
  it('should keep values below 1,000 bytes in bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(999)).toBe('999 B');
  });

  it('should scale larger values with metric multipliers', () => {
    expect(formatBytes(1_000)).toBe('1 KB');
    expect(formatBytes(2_048)).toBe('2.05 KB');
    expect(formatBytes(1_234_567)).toBe('1.23 MB');
    expect(formatBytes(40_000_000_000)).toBe('40 GB');
  });
});
