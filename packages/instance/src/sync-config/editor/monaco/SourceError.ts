import type * as monaco from 'monaco-editor';

const MONACO_WARNING: monaco.MarkerSeverity.Warning = 4;
const MONACO_ERROR: monaco.MarkerSeverity.Error = 8;

export enum SourceErrorType {
  Warning = 'warning',
  Error = 'error'
}

export interface SourceErrorOptions {
  type?: SourceErrorType;
  path: string;
  message: string;

  // 1-based numbers for lines and columns - compatible with Monaco
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

export class SourceError {
  type: SourceErrorType;
  path: string;

  message: string;

  // 1-based numbers for lines and columns - compatible with Monaco
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;

  constructor(options: SourceErrorOptions) {
    this.type = options.type || SourceErrorType.Error;
    this.message = options.message;
    this.startLineNumber = options.startLineNumber;
    this.startColumn = options.startColumn;
    this.endLineNumber = options.endLineNumber;
    this.endColumn = options.endColumn;
    this.path = options.path;
  }

  getMonacoMarker(): monaco.editor.IMarkerData {
    return {
      severity: this.type == SourceErrorType.Warning ? MONACO_WARNING : MONACO_ERROR,
      startLineNumber: this.startLineNumber,
      startColumn: this.startColumn,
      endLineNumber: this.endLineNumber,
      endColumn: this.endColumn,
      message: this.message
    };
  }
}
