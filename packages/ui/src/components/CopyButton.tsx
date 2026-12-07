/**
 * @fileoverview CopyButton component for copying text to clipboard
 * @module components/CopyButton
 */

import { Check, Copy } from 'lucide-react';
import React, { useState, type ReactElement } from 'react';
import { copyToClipboard } from '@/lib/clipboard';
import { Button } from './shadcn/button';
import { TooltipButton } from './TooltipButton';

type ButtonProps = React.ComponentProps<typeof Button>;
import { cn } from '@/lib/utils';

/**
 * Props for the CopyButton component.
 */
export interface CopyButtonProps {
  /** Text content to copy to clipboard */
  text: string;
  /** Additional CSS classes to apply to the button */
  className?: string;
  /** Whether to show only the icon without text labels @default false */
  iconOnly?: boolean;
  /** Button variant to use @default 'outline' */
  variant?: ButtonProps['variant'];
  /** Button size @default 'default' */
  size?: ButtonProps['size'];
  /** Called after the text is successfully copied to the clipboard */
  onCopy?: () => void;
  /** Shown on hover, and as "Copied" once copied. With `iconOnly` it also names the button. */
  tooltip?: string;
  /** The button's text, such as "Copy Claims" @default 'Copy to clipboard' */
  label?: string;
}

/**
 * Button component that copies text to clipboard on click.
 *
 * Provides visual feedback by changing the icon and label (if shown)
 * when the content is successfully copied. The feedback automatically
 * resets after 2 seconds.
 *
 * @component
 * @example
 * ```tsx
 * // Standard button with label
 * <CopyButton text="Hello, World!" />
 * ```
 *
 * @example
 * ```tsx
 * // Icon-only button
 * <CopyButton
 *   text="npm install package"
 *   iconOnly
 *   variant="ghost"
 *   size="sm"
 * />
 * ```
 */
export function CopyButton({
  text,
  className = '',
  iconOnly = false,
  variant = 'outline',
  size = 'default',
  onCopy,
  tooltip,
  label = 'Copy to clipboard'
}: CopyButtonProps): ReactElement {
  const [showCopied, setShowCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await copyToClipboard(text);
      setShowCopied(true);
      onCopy?.();
      setTimeout(() => setShowCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  return (
    <TooltipButton
      tooltip={tooltip && (showCopied ? 'Copied' : tooltip)}
      aria-label={iconOnly ? tooltip : undefined}
      variant={variant}
      size={size}
      onClick={handleCopy}
      className={cn('flex items-center gap-2', className)}>
      {showCopied ? (
        <>
          <Check className="w-4 h-4" />
          {!iconOnly && 'Copied'}
        </>
      ) : (
        <>
          <Copy className="w-4 h-4" />
          {!iconOnly && label}
        </>
      )}
    </TooltipButton>
  );
}
