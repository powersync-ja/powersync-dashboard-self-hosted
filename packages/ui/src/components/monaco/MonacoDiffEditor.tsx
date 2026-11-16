import { DiffEditor, type DiffEditorProps, type Monaco, type DiffOnMount } from '@monaco-editor/react';
import React, { type RefObject, useEffect, useRef } from 'react';
import { POWERSYNC_MONACO_THEME } from '@/lib/themes';
import { useMonacoTheme } from '@/components/theme/useMonacoTheme';

export type IStandaloneDiffEditor = Parameters<DiffOnMount>[0];

/**
 * Display style for the diff view.
 * - inline: Single column with additions/deletions marked
 * - side-by-side: Two columns showing original and modified
 */
export type DiffStyle = 'inline' | 'side-by-side';

export interface MonacoDiffEditorProps extends Pick<
  DiffEditorProps,
  | 'original'
  | 'modified'
  | 'originalLanguage'
  | 'modifiedLanguage'
  | 'language'
  | 'originalModelPath'
  | 'modifiedModelPath'
> {
  monacoRef: RefObject<Monaco | null>;
  editorRef: RefObject<IStandaloneDiffEditor | null>;
  onMount?: (editor: IStandaloneDiffEditor) => void;
  onModifiedChange?: (value: string | undefined) => void;
  mode: DiffStyle;
  /** Whether the modified pane allows editing. */
  readOnly?: boolean;
}

export const MonacoDiffEditor: React.FC<MonacoDiffEditorProps> = ({
  onModifiedChange,
  onMount,
  editorRef,
  monacoRef,
  mode,
  readOnly = false,
  ...rest
}) => {
  const { handleBeforeMount } = useMonacoTheme();
  const onModifiedChangeRef = useRef(onModifiedChange);
  useEffect(() => {
    onModifiedChangeRef.current = onModifiedChange;
  }, [onModifiedChange]);

  const handleEditorOnMount: DiffOnMount = async (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    const modifiedEditor = editor.getModifiedEditor();

    const modifiedModel = modifiedEditor.getModel();

    modifiedModel?.onDidChangeContent(() => {
      const value = modifiedEditor.getValue();
      onModifiedChangeRef.current?.(value);
    });

    onMount?.(editor);
  };

  return (
    <DiffEditor
      {...rest}
      theme={POWERSYNC_MONACO_THEME}
      beforeMount={handleBeforeMount}
      onMount={handleEditorOnMount}
      options={{
        readOnly,
        renderSideBySide: mode === 'side-by-side',
        renderOverviewRuler: false,
        minimap: { enabled: false }
      }}
    />
  );
};
