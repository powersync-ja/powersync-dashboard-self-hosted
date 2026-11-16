/**
 * @fileoverview ConfirmTooltipButton component for confirming destructive actions
 * @module components/ConfirmTooltipButton
 */

import React, { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Button } from './shadcn/button';

type ButtonProps = React.ComponentProps<typeof Button>;
import { Tooltip, TooltipContent, TooltipTrigger } from './shadcn/tooltip';
import { cn } from '@/lib/utils';

/**
 * Props for the ConfirmTooltipButton component.
 *
 * Extends ButtonProps to allow full customization of the button
 * while adding confirmation-specific functionality.
 */
export interface ConfirmTooltipButtonProps extends Omit<ButtonProps, 'onClick' | 'children'> {
  /**
   * Label text to display on the button.
   */
  label?: string;

  /**
   * Icon to display before the label (optional).
   */
  icon?: ReactElement;

  /**
   * Confirmation message shown in the tooltip after first click.
   * @default 'Click again to confirm'
   */
  confirmationText?: string;

  /**
   * Button variant to use in normal state.
   * @default 'outline'
   */
  variant?: ButtonProps['variant'];

  /**
   * Button variant to use in confirmation state.
   * @default 'destructive'
   */
  confirmVariant?: ButtonProps['variant'];

  /**
   * Callback function invoked when the action is confirmed (second click).
   */
  onConfirm: () => void;

  /**
   * Additional className for the button.
   */
  className?: string;

  /**
   * Additional className for the tooltip content.
   */
  tooltipClassName?: string;

  /**
   * Whether to disable the button.
   * @default false
   */
  disabled?: boolean;
}

/**
 * ConfirmTooltipButton component with two-click confirmation pattern.
 *
 * Provides a safety mechanism for destructive actions by requiring
 * two clicks to confirm. The first click enters confirmation mode,
 * showing a tooltip with confirmation text. The second click executes
 * the action. Clicking outside the button cancels confirmation mode.
 *
 * Features:
 * - Two-click confirmation pattern
 * - Customizable button variants for normal and confirmation states
 * - Customizable labels, icons, and tooltip text
 * - Automatic reset when clicking outside
 * - Fully typed with TypeScript
 * - Extends shadcn Button for consistent styling
 *
 */
export function ConfirmTooltipButton({
  label,
  icon,
  confirmationText = 'Click again to confirm',
  variant = 'outline',
  confirmVariant = 'destructive',
  onConfirm,
  className,
  tooltipClassName,
  disabled = false,
  ...buttonProps
}: ConfirmTooltipButtonProps): ReactElement {
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  /**
   * Handle button click - toggle confirmation state or execute action.
   */
  const handleClick = useCallback(() => {
    if (isConfirming) {
      // Second click: execute the confirmed action
      onConfirm();
      setIsConfirming(false);
    } else {
      // First click: enter confirmation mode
      setIsConfirming(true);
    }
  }, [isConfirming, onConfirm]);

  /**
   * Handle clicks outside the button to reset confirmation state.
   */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent): void => {
      if (buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
        setIsConfirming(false);
      }
    };

    if (isConfirming) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isConfirming]);

  return (
    <Tooltip open={isConfirming}>
      <TooltipTrigger asChild>
        <Button
          ref={buttonRef}
          variant={isConfirming ? confirmVariant : variant}
          onClick={handleClick}
          disabled={disabled}
          className={cn(className, 'border')}
          {...buttonProps}>
          {icon && icon}
          {label && <span>{label}</span>}
        </Button>
      </TooltipTrigger>
      <TooltipContent className={cn(tooltipClassName)}>
        <p>{confirmationText}</p>
      </TooltipContent>
    </Tooltip>
  );
}
