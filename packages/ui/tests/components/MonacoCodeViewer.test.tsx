import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MonacoCodeViewer } from '@/components/monaco/MonacoCodeViewer';
import type { MonacoEditorProps } from '@/components/monaco/MonacoEditor';

const capturedProps: MonacoEditorProps[] = [];

vi.mock('@/components/monaco/MonacoEditor', () => ({
  MonacoEditor: (props: MonacoEditorProps) => {
    capturedProps.push(props);
    return null;
  }
}));

describe('MonacoCodeViewer', () => {
  beforeEach(() => {
    capturedProps.length = 0;
  });

  it('uses unique Monaco model paths for viewers with the same filename', () => {
    render(
      <>
        <MonacoCodeViewer code="const page = true;" language="typescript" filename="powersync.ts" />
        <MonacoCodeViewer code="const drawer = true;" language="typescript" filename="powersync.ts" />
      </>
    );

    expect(capturedProps).toHaveLength(2);
    expect(capturedProps[0]?.path).toBeDefined();
    expect(capturedProps[1]?.path).toBeDefined();
    expect(capturedProps[0]?.path).not.toBe(capturedProps[1]?.path);
    expect(capturedProps[0]?.defaultPath).toBe('powersync.ts');
    expect(capturedProps[1]?.defaultPath).toBe('powersync.ts');
  });
});
