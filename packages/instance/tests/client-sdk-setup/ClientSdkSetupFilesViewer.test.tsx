import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ClientSdkSetupFilesViewer } from '../../src/client-sdk-setup/ClientSdkSetupFilesViewer';

let lastCopiedText = '';

vi.mock('@powersync-dashboard/ui', async () => {
  const React = await vi.importActual<typeof import('react')>('react');
  const actual = await vi.importActual<typeof import('@powersync-dashboard/ui')>('@powersync-dashboard/ui');

  return {
    ...actual,
    CopyButton: ({ text }: { text: string }) => (
      <button type="button" onClick={() => (lastCopiedText = text)}>
        Copy
      </button>
    )
  };
});

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  MonacoCodeViewer: ({ code, filename }: { code: string; filename: string }) => (
    <div data-testid="monaco-viewer">
      <span>{filename}</span>
      <pre>{code}</pre>
    </div>
  )
}));

describe('ClientSdkSetupFilesViewer', () => {
  beforeEach(() => {
    lastCopiedText = '';
  });

  it('switches file tabs and copies the active file', async () => {
    const user = userEvent.setup();

    render(
      <ClientSdkSetupFilesViewer
        files={[
          { id: 'schema', label: 'schema.ts', filename: 'schema.ts', language: 'typescript', code: 'schema-code' },
          {
            id: 'authenticator',
            label: 'PowerSyncAuthenticator.ts',
            filename: 'PowerSyncAuthenticator.ts',
            language: 'typescript',
            code: 'authenticator-code'
          }
        ]}
      />
    );

    expect(screen.getByRole('tab', { name: 'schema.ts' })).toBeInTheDocument();
    expect(screen.getByText('schema-code')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'PowerSyncAuthenticator.ts' }));

    expect(screen.getByText('authenticator-code')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Copy' }));

    expect(lastCopiedText).toBe('authenticator-code');
  });
});
