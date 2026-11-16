import { POWERSYNC_MONACO_THEME } from '@/lib/themes';
import { cn } from '@/lib/utils';
import { useMonacoTheme } from '@/components/theme/useMonacoTheme';
import '@/styles/monaco.css';
import Editor, { type EditorProps, type Monaco, type OnMount } from '@monaco-editor/react';
import { type RefObject } from 'react';
import type { editor } from 'monaco-editor';

export type IEditorStickyScrollOptions = editor.IEditorStickyScrollOptions;
export type IStandaloneCodeEditor = editor.IStandaloneCodeEditor;

export interface MonacoEditorProps extends Pick<
  EditorProps,
  'value' | 'language' | 'defaultLanguage' | 'path' | 'defaultPath'
> {
  className?: string;
  readOnly?: boolean;
  placeholder?: string;
  onMount?: OnMount;
  onChange?: (value: string | undefined) => void;
  onFocusChange?: (focused: boolean) => void;
  onHasSelection?: (value: boolean) => void;
  monacoRef: RefObject<Monaco | null>;
  editorRef: RefObject<IStandaloneCodeEditor | null>;
  stickyScrollOptions?: IEditorStickyScrollOptions;
  scrollBeyondLastLine?: boolean;
  fixedOverflowWidgets?: boolean;
  wordWrap?: 'on' | 'off';
}

export const MonacoEditor = ({
  value,
  editorRef,
  monacoRef,
  className,
  onChange,
  onMount,
  onHasSelection,
  onFocusChange,
  wordWrap,
  scrollBeyondLastLine,
  path,
  defaultPath,
  language,
  defaultLanguage,
  stickyScrollOptions,
  readOnly = false,
  placeholder = '',
  fixedOverflowWidgets = true
}: MonacoEditorProps) => {
  const { handleBeforeMount } = useMonacoTheme();

  const handleEditorOnMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    const model = editorRef.current.getModel();
    if (model !== null) {
      monacoRef.current.editor.setModelMarkers(model, 'owner', []);
    }

    editor.onDidChangeCursorSelection(({ selection }) => {
      const noSelection =
        selection.startLineNumber === selection.endLineNumber && selection.startColumn === selection.endColumn;
      onHasSelection?.(!noSelection);
    });

    // Track editor focus state
    editor.onDidFocusEditorText(() => {
      onFocusChange?.(true);
    });

    editor.onDidBlurEditorText(() => {
      onFocusChange?.(false);
    });

    onMount?.(editor, monaco);
  };

  function handleEditorChange(value: string | undefined) {
    onChange?.(value);
  }

  return (
    <Editor
      className={cn(className, 'monaco-editor')}
      theme={POWERSYNC_MONACO_THEME}
      beforeMount={handleBeforeMount}
      onMount={handleEditorOnMount}
      onChange={handleEditorChange}
      path={path ?? defaultPath}
      defaultPath={defaultPath}
      language={language ?? defaultLanguage}
      defaultLanguage={defaultLanguage}
      defaultValue={value ?? undefined}
      options={{
        automaticLayout: true,
        tabSize: 2,
        fontSize: 13,
        placeholder,
        readOnly,
        wordWrap,
        lineNumbersMinChars: 3,
        lineDecorationsWidth: 0,
        overviewRulerLanes: 0,
        overviewRulerBorder: false,
        hideCursorInOverviewRuler: true,
        codeLens: false,
        minimap: { enabled: false },
        padding: { top: 4 },
        scrollBeyondLastLine,
        fixedOverflowWidgets,
        scrollbar: {
          alwaysConsumeMouseWheel: false // Allow page scroll when at editor bounds
        },
        stickyScroll: stickyScrollOptions
      }}
    />
  );
};
