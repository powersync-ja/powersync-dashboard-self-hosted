import { describe, expect, it } from 'vitest';
import { InstanceRequestTimeoutError } from '../../src/instance-data/InstanceData';
import {
  buildValidationResult,
  compilerErrorToValidationResult,
  mapValidationErrorLine,
  type ValidationError,
  validationFailureResult
} from '../../src/sync-config/validation/sync-config-validation';

describe('validation utils', () => {
  it('maps API validation offsets to line and column numbers and keeps original content', () => {
    const syncRules = ['bucket_definitions:', '  global:', '    data:', '      - SELECT * FROM users'].join('\n');

    const result = buildValidationResult(syncRules, {
      content: undefined,
      errors: [
        {
          level: 'fatal',
          message: 'Unexpected token',
          location: {
            start_offset: syncRules.indexOf('SELECT'),
            end_offset: syncRules.indexOf('SELECT') + 'SELECT'.length
          }
        }
      ]
    });

    expect(result.content).toBe(syncRules);
    expect(result.errors).toEqual([
      expect.objectContaining({
        level: 'fatal',
        message: 'Unexpected token',
        lineNumber: 4,
        columnNumber: 9
      })
    ]);
  });

  it('formats validation errors with line snippet and caret pointer', () => {
    const content =
      'bucket_definitions:\n  global:\n    data:\n      - SELECT _id::text as id, "cdZone", "dsZone", "idZonePath" FROM "Zone"';
    const error: ValidationError = {
      level: 'fatal',
      message: 'Expected the statement to finish here',
      lineNumber: 4,
      columnNumber: 19
    };

    expect(mapValidationErrorLine(error, content)).toBe(
      [
        'line 4, column 19: Expected the statement to finish here',
        '      - SELECT _id::text as id, "cdZone", "dsZone", "idZonePath" FROM "Zone"',
        '                  ^'
      ].join('\n')
    );
  });

  it('falls back to the position prefix when content is missing', () => {
    const error: ValidationError = {
      level: 'warning',
      message: 'This is deprecated',
      lineNumber: 14,
      columnNumber: 12
    };

    expect(mapValidationErrorLine(error)).toBe('line 14, column 12: This is deprecated');
  });

  it('maps compiler diagnostics to validation errors with line and column numbers', () => {
    const syncRules = ['bucket_definitions:', '  global:', '    data:', '      - SELECT * FROM users'].join('\n');
    const startOffset = syncRules.indexOf('users');

    const result = compilerErrorToValidationResult(syncRules, {
      type: 'error',
      internalMessage: 'Compiler failed',
      diagnostics: [
        {
          startOffset,
          length: 'users'.length,
          message: 'Expected the statement to finish here'
        }
      ]
    });

    expect(result.content).toBe(syncRules);
    expect(result.errors).toEqual([
      expect.objectContaining({
        level: 'fatal',
        message: 'Expected the statement to finish here',
        lineNumber: 4,
        columnNumber: 23,
        location: {
          start_offset: startOffset,
          end_offset: startOffset + 'users'.length
        }
      })
    ]);
  });

  it('falls back to the compiler internal message when diagnostics are absent', () => {
    const result = compilerErrorToValidationResult('bucket_definitions: {}', {
      type: 'error',
      internalMessage: 'Unexpected compiler failure',
      diagnostics: []
    });

    expect(result.errors).toEqual([
      {
        level: 'fatal',
        message: 'Unexpected compiler failure'
      }
    ]);
  });

  it('reports validation that couldn’t run as a single fatal issue, with the reason', () => {
    expect(validationFailureResult(new Error('Instance is not provisioned'))).toEqual({
      errors: [
        {
          level: 'fatal',
          message:
            'An error occurred during validation. If the problem persists, check your queries or try again later. Error details: Instance is not provisioned'
        }
      ]
    });
  });

  it.each([
    { cause: 'the adapter', error: new InstanceRequestTimeoutError() },
    { cause: 'an aborted fetch', error: Object.assign(new Error('signal timed out'), { name: 'TimeoutError' }) }
  ])('asks to retry validation that timed out, as reported by $cause', ({ error }) => {
    expect(validationFailureResult(error).errors).toEqual([
      {
        level: 'fatal',
        message: 'Validation timed out. Please retry. If the problem persists, check your queries or try again later.'
      }
    ]);
  });
});
