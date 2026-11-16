/**
 * @fileoverview TooltipButton component for buttons whose tooltip must keep
 * working while the button is disabled.
 * @module components/TooltipButton
 */

import * as React from 'react';
import { LoadingButton, type LoadingButtonProps } from './LoadingButton';
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';
import { cn } from '@/lib/utils';

/**
 * Props for the TooltipButton component.
 *
 * Extends LoadingButtonProps, so `loading` and `loadingText` are supported
 * alongside all standard Button props.
 */
export interface TooltipButtonProps extends LoadingButtonProps {
  /** Tooltip content shown on hover/focus. When empty, no tooltip is attached. */
  tooltip: React.ReactNode;

  /** Delay in milliseconds before the tooltip opens. */
  delayDuration?: number;

  /** Additional className for the tooltip content. */
  tooltipClassName?: string;

  /** Side of the trigger the tooltip renders on. */
  tooltipSide?: React.ComponentProps<typeof TooltipContent>['side'];
}

/**
 * Button with an attached tooltip that also shows while the button is disabled.
 *
 * A natively disabled button receives no pointer or focus events, so it can
 * never open a Radix tooltip by itself. Following the official shadcn/ui
 * "disabled button" pattern, the button is wrapped in a span when disabled so
 * the span becomes the tooltip trigger instead. The span gets `tabIndex={0}`
 * so keyboard users can still reach the tooltip.
 */
export function TooltipButton({
  tooltip,
  delayDuration,
  tooltipClassName,
  tooltipSide,
  disabled,
  loading,
  ...buttonProps
}: TooltipButtonProps): React.ReactElement {
  const isDisabled = Boolean(disabled || loading);

  const button = (
    <LoadingButton disabled={disabled} loading={loading} {...buttonProps} />
  );

  if (!tooltip) {
    return button;
  }

  return (
    <Tooltip delayDuration={delayDuration}>
      <TooltipTrigger asChild>
        {isDisabled ? (
          <span className="inline-block w-fit" tabIndex={0}>
            {button}
          </span>
        ) : (
          button
        )}
      </TooltipTrigger>
      <TooltipContent side={tooltipSide} className={cn(tooltipClassName)}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}