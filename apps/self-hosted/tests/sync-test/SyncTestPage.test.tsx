import { screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../lib/render-app';
import {
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDiagnostics,
  onSchema,
  server,
  serviceData,
  supportedDiagnostics
} from '../lib/service-mocks';

// jsdom has no SQLite workers. Exercise the real page and Service adapter up to the SDK session.
const connect = vi.hoisted(() => vi.fn().mockResolvedValue({ status: 'connected' }));
vi.mock('@powersync-dashboard/instance/sync-test', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@powersync-dashboard/instance/sync-test')>()),
  useDiagnosticsSession: () => ({ session: null, connect })
}));

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
// jsdom's page is not a secure context; a dashboard over HTTPS or on localhost is.
beforeEach(() => vi.stubGlobal('isSecureContext', true));
afterEach(() => {
  server.resetHandlers();
  connect.mockClear();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function arrangeService() {
  server.use(
    onDiagnostics(() => serviceData(supportedDiagnostics())),
    onCurrentSyncConfig(() =>
      serviceData({
        current: {
          content:
            "config:\n  edition: 3\nstreams:\n  lists:\n    query: SELECT * FROM lists WHERE team = connection.parameter('team')\n"
        },
        next: null
      })
    ),
    onSchema(() => serviceData({ connections: [], defaultConnectionTag: 'default', defaultSchema: 'public' }))
  );
}

describe('self-hosted Sync Test', () => {
  it('opens from the sidebar and connects to the public client URL with the supplied JWT and parameters', async () => {
    arrangeService();
    const { user, router } = renderApp('/instance/health');
    await user.click(await screen.findByRole('link', { name: 'Sync Test' }));
    const field = await screen.findByLabelText('Client Token');
    const button = screen.getByRole('button', { name: 'Connect' });
    expect(button).toBeDisabled();
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0LXVzZXIifQ.test';
    await user.type(field, jwt);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Add Parameter' })).toHaveAttribute('aria-haspopup', 'menu')
    );
    await user.click(screen.getByRole('button', { name: 'Add Parameter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'team' }));
    await user.type(screen.getByLabelText('team value'), 'blue');
    expect(connect).not.toHaveBeenCalled();
    await user.click(button);
    expect(connect).toHaveBeenCalledWith(
      expect.objectContaining({
        credentials: { endpoint: 'https://sync.example.com', token: jwt },
        subject: 'test-user',
        params: { team: 'blue' }
      }),
      { isFresh: true }
    );
    expect(router.state.location.href).toBe('/instance/sync-test');
  });

  it('reports a malformed token before opening a client and clears the error when edited', async () => {
    arrangeService();
    const { user } = renderApp('/instance/sync-test');
    const field = await screen.findByLabelText('Client Token');
    await user.type(field, 'malformed');
    await user.click(screen.getByRole('button', { name: 'Connect' }));
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(/Enter a client JWT/);
    expect(connect).not.toHaveBeenCalled();
    await user.clear(field);
    expect(field).toHaveAttribute('aria-invalid', 'false');
  });

  it('links to Sync Streams when the Service has no deployed configuration', async () => {
    arrangeService();
    server.use(onCurrentSyncConfig(noActiveSyncConfig));
    renderApp('/instance/sync-test');
    expect(await screen.findByText('Nothing to Sync Yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Sync Streams' })).toHaveAttribute('href', '/instance/sync-streams');
    expect(screen.queryByLabelText('Client Token')).not.toBeInTheDocument();
  });

  it('asks for HTTPS outside a secure context, without reading the source schema for a form it does not show', async () => {
    arrangeService();
    const readCurrentSyncConfig = vi.fn(() =>
      serviceData({
        current: {
          content:
            "config:\n  edition: 3\nstreams:\n  lists:\n    query: SELECT * FROM lists WHERE team = connection.parameter('team')\n"
        },
        next: null
      })
    );
    const readSchema = vi.fn(() => serviceData({ connections: [] }));
    server.use(onCurrentSyncConfig(readCurrentSyncConfig), onSchema(readSchema));
    vi.stubGlobal('isSecureContext', false);
    renderApp('/instance/sync-test');

    expect(await screen.findByText('Sync Test Needs HTTPS')).toBeInTheDocument();
    await waitFor(() => expect(readCurrentSyncConfig).toHaveBeenCalled());
    // Give a schema read, which would follow the Sync Config, the chance to start.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(readSchema).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Client Token')).not.toBeInTheDocument();
  });

  it('explains how to configure a missing client URL', async () => {
    arrangeService();
    renderApp('/instance/sync-test', { clientUrl: '' });
    expect(await screen.findByText('No Client URL Configured')).toBeInTheDocument();
    expect(screen.queryByLabelText('Client Token')).not.toBeInTheDocument();
  });
});
