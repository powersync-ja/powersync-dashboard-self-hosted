import { render } from '@testing-library/react';
import type { MonacoDiffEditorProps } from '@powersync-dashboard/ui/monaco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncConfigMonacoDiffEditor } from '../../src/sync-config/editor/monaco/SyncConfigMonacoDiffEditor';

let capturedProps: MonacoDiffEditorProps | undefined;

vi.mock('../../src/sync-config/editor/monaco/useSyncConfigMonaco', () => ({
  useSyncConfigMonaco: vi.fn()
}));

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  MonacoDiffEditor: (props: MonacoDiffEditorProps) => {
    capturedProps = props;
    return null;
  }
}));

describe('SyncConfigMonacoDiffEditor', () => {
  beforeEach(() => {
    capturedProps = undefined;
  });

  it('stops forwarding modified content when editing becomes unavailable', () => {
    const onModifiedChange = vi.fn();
    const { rerender } = render(<SyncConfigMonacoDiffEditor mode="inline" onModifiedChange={onModifiedChange} />);
    capturedProps?.onModifiedChange?.('streams: permitted');
    expect(onModifiedChange).toHaveBeenCalledWith('streams: permitted');
    onModifiedChange.mockClear();

    rerender(<SyncConfigMonacoDiffEditor mode="inline" onModifiedChange={onModifiedChange} readOnly />);
    capturedProps?.onModifiedChange?.('streams: forbidden');

    expect(capturedProps?.readOnly).toBe(true);
    expect(onModifiedChange).not.toHaveBeenCalled();
  });
});
