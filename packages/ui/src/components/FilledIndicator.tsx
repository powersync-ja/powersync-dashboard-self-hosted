/**
 * @fileoverview FilledIndicator component for displaying a filled bar based on a value
 * @module components/FilledIndicator
 */

import { type ReactElement } from 'react';
import { cn } from '@/lib/utils';

/**
 * Props for the FilledIndicator component.
 */
export interface FilledIndicatorProps {
  /** Current value to display */
  value: number;
  /** Minimum value @default 0 */
  min?: number;
  /** Maximum value @default 100 */
  max?: number;
  /** Height of the indicator @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Additional CSS classes for the container */
  className?: string;
  /** Additional CSS classes for the filled portion */
  fillClassName?: string;
}

/**
 * FilledIndicator component that displays a filled bar based on a value between min and max.
 *
 * Unlike a progress bar, this component does not animate and simply displays
 * the current fill level based on the provided value.
 *
 * @component
 * @example
 * ```tsx
 * // Basic usage
 * <FilledIndicator value={75} />
 * ```
 *
 * @example
 * ```tsx
 * // With custom range and value display
 * <FilledIndicator
 *   value={250}
 *   min={0}
 *   max={1000}
 *   size="lg"
 * />
 * ```
 *
 * @example
 * ```tsx
 * // With custom value formatting
 * <FilledIndicator
 *   value={7.5}
 *   min={0}
 *   max={10}
 * />
 * ```
 */
export function FilledIndicator({
  value,
  min = 0,
  max = 100,
  size = 'lg',
  className,
  fillClassName
}: FilledIndicatorProps): ReactElement {
  // Calculate percentage, ensuring it's between 0 and 100
  const clampedValue = Math.max(min, Math.min(max, value));
  const percentage = max === min ? 0 : ((clampedValue - min) / (max - min)) * 100;

  // Size variants
  const sizeClasses = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3'
  };

  return (
    <div className={cn('w-full', className)}>
      <div className={cn('relative w-full overflow-hidden rounded-full bg-input', sizeClasses[size])}>
        <div
          className={cn('h-full transition-none rounded-full bg-[image:var(--loader-gradient)]', fillClassName)}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
