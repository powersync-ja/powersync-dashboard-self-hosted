/**
 * @fileoverview Reusable dialog for intercepting navigation when unsaved/undeployed changes exist.
 * Presents a three-action footer: a left-aligned discard action and a right-aligned
 * group of "stay on page" and "proceed" actions.
 * @module components/UnsavedChangesDialog
 */

import type { ReactElement } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from './shadcn/alert-dialog';

export interface UnsavedChangesDialogProps {
  /** Controls dialog visibility – typically bound to a router blocker's blocked status. */
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Dialog heading. */
  title?: string;
  /** Explanatory text rendered inside the description area. */
  description: string;
  /** Label for the left-aligned discard button. */
  discardLabel?: string;
  /** Fires when the user chooses to discard changes and leave the page. */
  onDiscard?: () => void;
  /** Label for the right-aligned primary action (e.g. "Proceed", "Save and Deploy"). */
  primaryLabel?: string;
  /** Fires when the user chooses the primary action. */
  onPrimary?: () => void;
  /** Label for the "stay and keep editing" secondary button. */
  secondaryLabel?: string;
  /** Fires when the user chooses the secondary action. */
  onSecondary?: () => void;
}

/**
 * Navigation-blocking dialog shown when the user attempts to leave a page
 * that has unsaved or undeployed changes.
 *
 * Footer layout mirrors the established pattern used across settings and editor pages:
 *   [Discard]          [Secondary]  [Primary]
 */
export function UnsavedChangesDialog({
  open,
  onOpenChange,
  description,
  onDiscard,
  onPrimary,
  primaryLabel,
  onSecondary,
  secondaryLabel = 'Cancel',
  discardLabel = 'Discard Changes',
  title = 'Unsaved Changes'
}: UnsavedChangesDialogProps): ReactElement {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-between">
          <AlertDialogCancel className="justify-self-start" onClick={onDiscard}>
            {discardLabel}
          </AlertDialogCancel>
          <div className="flex flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={onSecondary}>{secondaryLabel}</AlertDialogCancel>
            {primaryLabel && <AlertDialogAction onClick={onPrimary}>{primaryLabel}</AlertDialogAction>}
          </div>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
