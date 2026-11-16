import React, { useEffect, useId, useMemo, useRef } from 'react';
import type { Monaco } from '@monaco-editor/react';
import { MonacoEditor } from '@/components/monaco/MonacoEditor';
import type { IStandaloneCodeEditor } from '@/components/monaco/MonacoEditor';
import { cn } from '@/lib/utils';

const LANGUAGE_OVERRIDES: Record<string, string> = {
  flutterFlow: 'json',
  dotNet: 'csharp',
  js: 'javascript',
  jsLegacy: 'javascript',
  'react-native': 'typescript',
  ts: 'typescript'
};

export interface MonacoCodeViewerProps {
  code: string;
  language: string;
  filename: string;
  modelPath?: string;
  className?: string;
  maxHeight?: number;
  minHeight?: number;
  /** Fill the height the parent gives it instead of sizing to the code between minHeight and maxHeight */
  shouldFillContainer?: boolean;
}

export const MonacoCodeViewer: React.FC<MonacoCodeViewerProps> = ({
  code,
  language,
  className,
  filename,
  modelPath,
  minHeight = 100,
  maxHeight = 500,
  shouldFillContainer = false
}) => {
  const instanceId = useId();
  const editorRef = useRef<IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (editorRef.current && code != null) {
      const currentValue = editorRef.current.getValue();
      if (currentValue !== code) {
        editorRef.current.setValue(code);
      }
    }
  }, [code]);

  const updateEditorHeight = () => {
    const editor = editorRef.current;
    const container = containerRef.current;
    if (!editor || !container) {
      return;
    }

    const contentHeight = editor.getContentHeight();
    const clampedHeight = Math.min(maxHeight, Math.max(minHeight, contentHeight));

    container.style.height = `${clampedHeight}px`;
    editor.layout();
  };

  const handleMount = (editor: IStandaloneCodeEditor) => {
    // The editor's automatic layout follows the container, so there is nothing to size.
    if (shouldFillContainer) {
      return;
    }

    // Listen for content size changes
    editor.onDidContentSizeChange(updateEditorHeight);

    // Initial sizing
    updateEditorHeight();
  };

  const resolvedLanguage = LANGUAGE_OVERRIDES[language] || language;
  const resolvedModelPath = useMemo(
    () => modelPath ?? `viewer://${instanceId.replace(/:/g, '_')}/${filename}`,
    [filename, instanceId, modelPath]
  );

  return (
    <div ref={containerRef} className={cn('w-full overflow-hidden', shouldFillContainer && 'h-full', className)}>
      <MonacoEditor
        monacoRef={monacoRef}
        editorRef={editorRef}
        value={code}
        path={resolvedModelPath}
        defaultPath={filename}
        language={resolvedLanguage}
        defaultLanguage={resolvedLanguage}
        readOnly={true}
        onMount={handleMount}
        stickyScrollOptions={{
          enabled: false
        }}
        scrollBeyondLastLine={false}
      />
    </div>
  );
};
