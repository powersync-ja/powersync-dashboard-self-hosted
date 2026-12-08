/**
 * @fileoverview The numbered steps that Read Setup and Write Setup start with
 * @module client-sdk-setup/SetupSteps
 */

import { cn } from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';

interface SetupStepsProps {
  /** One `li` per step. A step can be left out conditionally, since the numbers are counted in CSS. */
  children: ReactNode;
}

/**
 * The steps are the page's instructions, so they use the foreground color with each number in a small
 * badge. Muted text read as hint text in dark mode. A wrapped step lines up under its first line.
 */
export function SetupSteps({ children }: SetupStepsProps) {
  return (
    <ol
      className={cn(
        'space-y-1.5 text-sm text-foreground [counter-reset:setup-step]',
        '*:relative *:pl-7 *:[counter-increment:setup-step]',
        // A 1.25rem badge, the height of the first line, so the number sits level with it.
        '*:before:absolute *:before:top-0 *:before:left-0 *:before:flex *:before:size-5 *:before:items-center *:before:justify-center',
        '*:before:rounded-full *:before:bg-muted *:before:text-xs *:before:font-semibold *:before:content-[counter(setup-step)]'
      )}>
      {children}
    </ol>
  );
}
