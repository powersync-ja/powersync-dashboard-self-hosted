/**
 * @fileoverview Validation results for sync config, located by line and column
 * @module sync-config/validation/sync-config-validation
 */

import type {
  SyncConfigValidationIssue,
  SyncConfigValidationResponse,
  SyncRulesMigration
} from '../../instance-data/InstanceData';

export type ValidationError = SyncConfigValidationIssue & {
  lineNumber?: number;
  columnNumber?: number;
};

/** What the editor shows after validating, or after a migration that couldn't complete. */
export interface ValidationResult {
  /** The content the issues point into */
  content?: string;
  errors: ValidationError[];
}

type MigrationFailure = Extract<SyncRulesMigration, { type: 'error' }>;

const VALIDATION_TIMED_OUT =
  'Validation timed out. Please retry. If the problem persists, check your queries or try again later.';

export function getLineAndColumnFromCharOffset(text: string, startCharOffset: number) {
  const lines = text.split('\n');
  let charCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] || '';
    const lineLengthWithNewline = line.length + 1;

    if (charCount + lineLengthWithNewline > startCharOffset) {
      return {
        lineNumber: i + 1,
        columnNumber: startCharOffset - charCount + 1
      };
    }

    charCount += lineLengthWithNewline;
  }

  const lastLine = lines[lines.length - 1] || '';
  return {
    lineNumber: lines.length,
    columnNumber: lastLine.length + 1
  };
}

const mapValidationErrors = (content: string, errors: SyncConfigValidationIssue[]): ValidationError[] => {
  return (errors || []).map((err) => ({
    ...err,
    ...(err.location ? getLineAndColumnFromCharOffset(content, err.location.start_offset) : {})
  }));
};

/** Locates each issue the instance reported in the content that was validated. */
export const buildValidationResult = (content: string, result: SyncConfigValidationResponse): ValidationResult => {
  return {
    content: result.content ?? content,
    errors: mapValidationErrors(content, result.errors)
  };
};

/**
 * Validation that couldn't run, shown as one fatal issue so it reads differently from issues the
 * instance found in the content.
 */
export const validationFailureResult = (error: unknown): ValidationResult => {
  const isTimeout = error instanceof Error && error.name === 'TimeoutError';
  const details = error instanceof Error ? error.message : String(error);
  const message = isTimeout
    ? VALIDATION_TIMED_OUT
    : `An error occurred during validation. If the problem persists, check your queries or try again later. Error details: ${details}`;
  return { errors: [{ level: 'fatal', message }] };
};

export const diagnosticToValidationError = (
  syncRules: string,
  diagnostic: MigrationFailure['diagnostics'][number]
): ValidationError => {
  const position = getLineAndColumnFromCharOffset(syncRules, diagnostic.startOffset);

  return {
    level: 'fatal',
    message: diagnostic.message,
    location: {
      start_offset: diagnostic.startOffset,
      end_offset: diagnostic.startOffset + diagnostic.length
    },
    ...position
  };
};

/** Why Sync Rules couldn't be migrated, located in the Sync Rules where the migrator says. */
export const compilerErrorToValidationResult = (
  syncRules: string,
  compilerError: MigrationFailure
): ValidationResult => {
  const errors =
    compilerError.diagnostics.length > 0
      ? compilerError.diagnostics.map((diagnostic) => diagnosticToValidationError(syncRules, diagnostic))
      : [{ level: 'fatal', message: compilerError.internalMessage } satisfies ValidationError];

  return {
    content: syncRules,
    errors
  };
};

export const mapValidationErrorLine = (error: ValidationError, content?: string): string => {
  const { message, lineNumber, columnNumber } = error;
  const positionPrefix = lineNumber
    ? columnNumber
      ? `line ${lineNumber}, column ${columnNumber}: ${message}`
      : `line ${lineNumber}: ${message}`
    : message;

  if (!content || !lineNumber) {
    return positionPrefix;
  }

  const sourceLine = content.split('\n')[lineNumber - 1];
  if (sourceLine == null) {
    return positionPrefix;
  }

  const caretPrefix = `${' '.repeat(Math.max((columnNumber ?? 1) - 1, 0))}^`;

  return `${positionPrefix}\n${sourceLine}\n${caretPrefix}`;
};
