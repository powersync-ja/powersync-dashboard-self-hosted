/**
 * Stands in for `@powersync-dashboard/ui/monaco`, whose editors need a real browser. Each editor is
 * a textarea showing the content Monaco would; `fireEvent.change` on it is a person typing.
 */
import type { ReactElement } from 'react';
import { vi } from 'vitest';

interface MonacoEditorProps {
  value?: string;
  readOnly?: boolean;
  placeholder?: string;
  onChange?: (value: string | undefined) => void;
}

export function MonacoEditor({ value, readOnly, placeholder, onChange }: MonacoEditorProps): ReactElement {
  const content = value ?? '';
  return (
    <textarea
      // Re-mounts when the shown content changes, as the real editor's model is replaced.
      key={content}
      aria-label="Sync Config YAML"
      defaultValue={content}
      readOnly={readOnly}
      placeholder={placeholder}
      onChange={(event) => onChange?.(event.target.value)}
    />
  );
}

interface MonacoDiffEditorProps {
  original?: string;
  modified?: string;
}

export function MonacoDiffEditor({ original, modified }: MonacoDiffEditorProps): ReactElement {
  return (
    <div data-testid="diff-editor">
      <pre>{original}</pre>
      <pre>{modified}</pre>
    </div>
  );
}

interface MonacoCodeViewerProps {
  code: string;
  filename: string;
}

export function MonacoCodeViewer({ code, filename }: MonacoCodeViewerProps): ReactElement {
  return <textarea aria-label={filename} value={code} readOnly />;
}

export const useMonaco = () => null;
export const monaco = {};
export const registerMonacoWorker = vi.fn();
