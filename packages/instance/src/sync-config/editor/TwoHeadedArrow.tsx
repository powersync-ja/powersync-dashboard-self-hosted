/**
 * @fileoverview Two-headed arrow icon component for diff comparison view.
 * @module sync-config/editor/TwoHeadedArrow
 */

import React, { type ReactElement } from 'react';

export interface TwoHeadedArrowProps {
  /** Width of the SVG (default: 80) */
  width?: number;
  /** Height of the SVG (default: 24) */
  height?: number;
  /** Color of the arrow (default: currentColor) */
  color?: string;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Two-headed horizontal arrow SVG component.
 * Used in diff mode to indicate comparison between two versions.
 */
export function TwoHeadedArrow({
  width = 80,
  height = 24,
  color = 'currentColor',
  className
}: TwoHeadedArrowProps): ReactElement {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 80 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true">
      {/* Left arrow */}
      <path
        d="M10 12L2 12M2 12L6 8M2 12L6 16"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Center line */}
      <line x1="10" y1="12" x2="70" y2="12" stroke={color} strokeWidth="2" strokeLinecap="round" />
      {/* Right arrow */}
      <path
        d="M70 12L78 12M78 12L74 8M78 12L74 16"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
