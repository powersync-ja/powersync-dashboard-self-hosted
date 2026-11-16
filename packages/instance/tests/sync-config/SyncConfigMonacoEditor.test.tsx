import { describe, beforeEach, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { createRef } from 'react';
import type { MonacoEditorProps } from '@powersync-dashboard/ui/monaco';
import { SyncConfigMonacoEditor } from '../../src/sync-config/editor/monaco/SyncConfigMonacoEditor';

let capturedProps: MonacoEditorProps | null = null;

vi.mock('../../src/sync-config/editor/monaco/useSyncConfigMonaco', () => ({
  useSyncConfigMonaco: vi.fn()
}));

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  MonacoEditor: (props: MonacoEditorProps) => {
    capturedProps = props;
    return null;
  }
}));

describe('SyncConfigMonacoEditor', () => {
  beforeEach(() => {
    capturedProps = null;
  });

  it('forwards empty-string changes to the parent draft buffer', () => {
    const handleChange = vi.fn();

    render(
      <SyncConfigMonacoEditor
        value={'streams:\n  - persisted'}
        editorRef={createRef()}
        onChange={handleChange}
        readOnly={false}
      />
    );

    expect(capturedProps).not.toBeNull();

    capturedProps?.onChange?.('');

    expect(handleChange).toHaveBeenCalledWith('');
  });
});
