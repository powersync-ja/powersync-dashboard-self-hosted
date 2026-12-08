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
  /**
   * Fill the height the parent gives it instead of sizing to the code between minHeight and maxHeight. The
   * page then scrolls before the code does, so the editor never stops the page halfway.
   */
  shouldFillContainer?: boolean;
}

/**
 * Until the page around the editor is scrolled to its end, the wheel scrolls the page even over the code.
 * Without this, the code catches the wheel as soon as it reaches the pointer and the page stops with the
 * editor cut off. Once the page is at its end the wheel scrolls the code, and scrolling up past the first
 * line hands it back to the page (`alwaysConsumeMouseWheel: false`). Returns the cleanup.
 */
function scrollPageBeforeCode(editor: IStandaloneCodeEditor, container: HTMLElement): () => void {
  const scrollParent = findScrollParent(container);
  const scrollingElement = scrollParent ?? document.scrollingElement;
  let isHandlingWheel: boolean | undefined;

  const update = () => {
    if (!scrollingElement) {
      return;
    }
    const { scrollTop, clientHeight, scrollHeight } = scrollingElement;
    // Rounded up, since a zoomed page can stop a fraction of a pixel short of its end.
    const isPageAtEnd = Math.ceil(scrollTop + clientHeight) >= scrollHeight - 1;
    if (isPageAtEnd !== isHandlingWheel) {
      isHandlingWheel = isPageAtEnd;
      editor.updateOptions({ scrollbar: { handleMouseWheel: isPageAtEnd } });
    }
  };

  const scrollTarget: HTMLElement | Window = scrollParent ?? window;
  scrollTarget.addEventListener('scroll', update, { passive: true });
  // The page's end moves when the window or anything above the editor changes size.
  const resizeObserver = new ResizeObserver(update);
  resizeObserver.observe(container);
  resizeObserver.observe(scrollParent ?? document.body);
  update();

  return () => {
    scrollTarget.removeEventListener('scroll', update);
    resizeObserver.disconnect();
  };
}

/** The nearest ancestor that scrolls its content, or undefined when the window does. */
function findScrollParent(element: HTMLElement): HTMLElement | undefined {
  for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent;
    }
  }
  return undefined;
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

  const disposeWheelHandoffRef = useRef<(() => void) | null>(null);

  useEffect(() => () => disposeWheelHandoffRef.current?.(), []);

  const handleMount = (editor: IStandaloneCodeEditor) => {
    // The editor's automatic layout follows the container, so there is nothing to size.
    if (shouldFillContainer) {
      if (containerRef.current) {
        disposeWheelHandoffRef.current?.();
        disposeWheelHandoffRef.current = scrollPageBeforeCode(editor, containerRef.current);
      }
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
