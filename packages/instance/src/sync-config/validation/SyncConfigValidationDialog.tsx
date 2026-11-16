/**
 * @fileoverview Confirmation dialog for deploying sync config that failed validation
 * @module sync-config/validation/SyncConfigValidationDialog
 */

import React from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  TooltipButton,
  ScrollArea
} from '@powersync-dashboard/ui';
import type { ReactElement } from 'react';
import { Info } from 'lucide-react';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import type { SyncConfigFormat } from '../../instance-data/InstanceData';
import { syncConfigTerm } from '../terminology';
import type { ValidationResult } from './sync-config-validation';
import { ValidationErrors } from './ValidationErrors';
import { getSyncConfigEditorCapabilities } from '../editor/sync-config-editor-capabilities';

/**
 * Properties for the sync config validation failure dialog
 */
export interface SyncConfigValidationDialogProps {
  /** Whether the dialog is open */
  open: boolean;
  /** The format of the content being deployed, for Sync Rules vs Sync Streams wording */
  format: SyncConfigFormat;
  /** Callback when dialog open state changes */
  onOpenChange: (open: boolean) => void;
  validationResult: ValidationResult | null;
  /** Callback when user chooses to continue editing */
  onContinueEditing: () => void;
  /** Callback when user chooses to deploy anyway */
  onDeployAnyway: () => void;
  /** Whether deployment is currently in progress */
  isDeploying?: boolean;
}

/**
 * Dialog component for confirming a sync config deployment when validation fails.
 *
 * Displays validation errors and provides options to continue editing or deploy anyway.
 * Includes proper keyboard navigation support and ARIA labeling for accessibility.
 * The dialog is modal and requires user interaction to proceed.
 *
 */
export function SyncConfigValidationDialog({
  open,
  format,
  onOpenChange,
  validationResult,
  onContinueEditing,
  onDeployAnyway,
  isDeploying = false
}: SyncConfigValidationDialogProps): ReactElement {
  const { capabilities } = useInstanceData();
  const syncStreamsOrRules = syncConfigTerm(format);
  const { canDeploy, deployReason } = getSyncConfigEditorCapabilities(capabilities);

  const handleContinueEditing = () => {
    onContinueEditing();
    onOpenChange(false);
  };

  const handleDeployAnyway = () => {
    if (!canDeploy || isDeploying) {
      return;
    }
    onDeployAnyway();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-150"
        onEscapeKeyDown={handleContinueEditing}
        onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{syncStreamsOrRules} Validation Failed</DialogTitle>
          <DialogDescription>
            The following errors were detected in your {syncStreamsOrRules} definitions:
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className={'max-h-80'}>
          <ValidationErrors format={format} validationResult={validationResult} />
        </ScrollArea>

        <DialogFooter>
          <TooltipButton
            tooltip={deployReason && <p>{deployReason}</p>}
            variant="destructive"
            onClick={handleDeployAnyway}
            loading={isDeploying}
            disabled={isDeploying || !canDeploy}>
            <Info className="w-4 h-4" />
            Deploy Anyway
          </TooltipButton>
          <Button variant="outline" onClick={handleContinueEditing} disabled={isDeploying}>
            Continue Editing
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
