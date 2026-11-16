const formatter = new Intl.NumberFormat('en-US');

/**
 * Formats a number with commas as thousands separators.
 * Example: 500000 -> "500,000"
 */
export function formatNumberWithCommas(num: number): string {
  return formatter.format(num);
}

const dataSizeFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

// Metric (decimal) multipliers relative to a kilobyte — GB, not GiB.
const KILOBYTE_SCALES = [
  { threshold: 1_000_000_000, unit: 'TB' },
  { threshold: 1_000_000, unit: 'GB' },
  { threshold: 1_000, unit: 'MB' }
] as const;

/**
 * Formats a size in kilobytes as a human-readable string, auto-scaling
 * to MB/GB/TB using metric (1000-based) multipliers.
 * Example: 40000000 -> "40 GB"
 */
export function formatKilobytes(kilobytes: number): string {
  for (const { threshold, unit } of KILOBYTE_SCALES) {
    if (kilobytes >= threshold) {
      return `${dataSizeFormatter.format(kilobytes / threshold)} ${unit}`;
    }
  }
  return `${dataSizeFormatter.format(kilobytes)} KB`;
}

/**
 * Formats a size in bytes as a human-readable string, auto-scaling to KB/MB/GB/TB using metric
 * (1000-based) multipliers.
 * Example: 1234567 -> "1.23 MB"
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1_000) {
    return `${dataSizeFormatter.format(bytes)} B`;
  }
  return formatKilobytes(bytes / 1_000);
}
