import { render } from '@testing-library/react';
import { createRef } from 'react';
import type { DiffEditorProps, Monaco } from '@monaco-editor/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MonacoDiffEditor, type IStandaloneDiffEditor } from '@/components/monaco/MonacoDiffEditor';

let capturedProps: DiffEditorProps | undefined;

vi.mock('@monaco-editor/react', () => ({
  DiffEditor: (props: DiffEditorProps) => {
    capturedProps = props;
    return null;
  }
}));

describe('MonacoDiffEditor', () => {
  beforeEach(() => {
    capturedProps = undefined;
  });

  it('updates the modified pane’s read-only setting when editing permission changes', () => {
    const editorRef = createRef<IStandaloneDiffEditor>();
    const monacoRef = createRef<Monaco>();
    const { rerender } = render(<MonacoDiffEditor mode="side-by-side" editorRef={editorRef} monacoRef={monacoRef} />);
    expect(capturedProps?.options?.readOnly).toBe(false);

    rerender(<MonacoDiffEditor mode="side-by-side" editorRef={editorRef} monacoRef={monacoRef} readOnly />);

    expect(capturedProps?.options?.readOnly).toBe(true);
  });

  it('uses the current change handler without remounting the editor', async () => {
    const editorRef = createRef<IStandaloneDiffEditor>();
    const monacoRef = createRef<Monaco>();
    const originalHandler = vi.fn();
    const currentHandler = vi.fn();
    let notifyChange: (() => void) | undefined;
    const editor = {
      getModifiedEditor: () => ({
        getValue: () => 'streams: updated',
        getModel: () => ({
          onDidChangeContent: (listener: () => void) => {
            notifyChange = listener;
          }
        })
      })
    } as unknown as IStandaloneDiffEditor;
    const { rerender } = render(
      <MonacoDiffEditor
        mode="side-by-side"
        editorRef={editorRef}
        monacoRef={monacoRef}
        onModifiedChange={originalHandler}
      />
    );
    await capturedProps?.onMount?.(editor, {} as Monaco);
    notifyChange?.();
    expect(originalHandler).toHaveBeenCalledWith('streams: updated');
    originalHandler.mockClear();

    rerender(
      <MonacoDiffEditor
        mode="side-by-side"
        editorRef={editorRef}
        monacoRef={monacoRef}
        onModifiedChange={currentHandler}
      />
    );
    notifyChange?.();

    expect(currentHandler).toHaveBeenCalledWith('streams: updated');
    expect(originalHandler).not.toHaveBeenCalled();
  });
});
