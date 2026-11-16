/**
 * @fileoverview Validation feedback for sync config
 * @module sync-config/validation/ValidationErrors
 */

import type { ReactElement } from 'react';
import { Button, cn } from '@powersync-dashboard/ui';
import { X } from 'lucide-react';
import type { SyncConfigFormat } from '../../instance-data/InstanceData';
import { syncConfigTerm } from '../terminology';
import { mapValidationErrorLine, type ValidationResult } from './sync-config-validation';
import { ValidationBox } from './ValidationBox';

/**
 * Properties for the ValidationErrors component
 */
export interface ValidationErrorsProps {
  /** The format of the validated content, for Sync Rules vs Sync Streams wording */
  format: SyncConfigFormat;
  validationResult: ValidationResult | null;
  onDismiss?: () => void;
  /** Optional className for customization */
  className?: string;
}

/**
 * Displays validation feedback as separate error and warning boxes stacked vertically.
 *
 * Designed to work in both light and dark modes with proper contrast and readability.
 * Supports success, warning, and error states with appropriate color schemes.
 */
export function ValidationErrors({
  format,
  validationResult,
  onDismiss,
  className = ''
}: ValidationErrorsProps): ReactElement {
  const syncStreamsOrRules = syncConfigTerm(format);

  const errorsOrWarnings = validationResult?.errors ?? [];
  const validationContent = validationResult?.content;

  const errors = errorsOrWarnings
    .filter((e) => e.level === 'fatal')
    .map((error) => mapValidationErrorLine(error, validationContent));
  const warnings = errorsOrWarnings
    .filter((e) => e.level === 'warning')
    .map((warning) => mapValidationErrorLine(warning, validationContent));
  const hasWarnings = warnings.length > 0;
  const hasErrors = errors.length > 0;

  const dismissButton = onDismiss ? (
    <Button
      variant="ghost"
      className="hover:bg-accent hover:text-inherit dark:hover:bg-accent/10"
      size="icon"
      onClick={onDismiss}
      aria-label="Dismiss validation message">
      <X className="w-4 h-4" />
    </Button>
  ) : null;

  if (!hasErrors && !hasWarnings) {
    return (
      <ValidationBox
        title={`✓ Valid: ${syncStreamsOrRules} validation passed successfully`}
        level={'success'}
        dismissButton={dismissButton}
      />
    );
  }

  return (
    <div className={cn('space-y-3', className)}>
      {hasErrors && (
        <ValidationBox
          title={`⚠ ${errors.length} ${errors.length === 1 ? 'Error' : 'Errors'}`}
          items={errors}
          level={'error'}
          dismissButton={!hasWarnings ? dismissButton : null}
        />
      )}
      {hasWarnings && (
        <ValidationBox
          title={`⚠ ${warnings.length} ${warnings.length === 1 ? 'Warning' : 'Warnings'}`}
          items={warnings}
          level={'warning'}
          dismissButton={dismissButton}
        />
      )}
    </div>
  );
}
