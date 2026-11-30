import { formatServiceVersion } from '@powersync-dashboard/instance';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DASHBOARD_VERSION } from '~/config/dashboard-version';
import { createQueryClient } from '~/config/query-client';
import { MINIMUM_SERVICE_VERSION } from '~/service/service-status';
import { renderApp } from '../lib/render-app';
import {
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDiagnostics,
  onSchema,
  proxyServiceUnreachable,
  server,
  serviceData,
  serviceError,
  supportedDiagnostics
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const arrangeSupportedService = () =>
  server.use(
    onDiagnostics(() => serviceData(supportedDiagnostics())),
    onCurrentSyncConfig(() => noActiveSyncConfig()),
    onSchema(() => serviceData({ connections: [], defaultSchema: 'public' }))
  );

/** The page shown: its title, or Health, which has none, by its Issues card. */
const currentPage = () =>
  screen.queryByRole('heading', { level: 1 })?.textContent ??
  (screen.queryByText('Issues', { selector: '[data-slot=card-title]' }) ? 'Health' : undefined);

const expectPage = (title: string) => waitFor(() => expect(currentPage()).toBe(title));

describe('Self-hosted Dashboard routes', () => {
  it.each([
    ['/instance/health', 'Health'],
    ['/instance/sync-streams', 'Sync Streams'],
    ['/instance/read-setup', 'Read Setup'],
    ['/instance/write-setup', 'Write Setup'],
    ['/instance/settings', 'Settings']
  ])('opens %s directly, as a refresh there does', async (path, title) => {
    arrangeSupportedService();

    const { router } = renderApp(path);

    await expectPage(title);
    expect(router.state.location.pathname).toBe(path);
  });

  it.each([
    ['/instance/client-sdk-setup?language=dart', '/instance/read-setup', 'Read Setup'],
    ['/instance/write-endpoint', '/instance/write-setup', 'Write Setup']
  ])('sends the old address %s to %s', async (oldPath, newPath, title) => {
    arrangeSupportedService();

    const { router } = renderApp(oldPath);

    await expectPage(title);
    expect(router.state.location.pathname).toBe(newPath);
    expect(router.state.location.search).toEqual(oldPath.includes('language') ? { language: 'dart' } : {});
  });

  it.each(['/', '/instance'])('sends %s to Health', async (path) => {
    arrangeSupportedService();

    const { router } = renderApp(path);

    await expectPage('Health');
    expect(router.state.location.pathname).toBe('/instance/health');
  });

  it('navigates between the four pages', async () => {
    arrangeSupportedService();
    const { user, router } = renderApp('/instance/health');
    await expectPage('Health');

    const sidebar = () => document.querySelector<HTMLElement>('[data-sidebar=sidebar]')!;
    await user.click(within(sidebar()).getByRole('link', { name: 'Settings' }));

    await expectPage('Settings');
    expect(router.state.location.pathname).toBe('/instance/settings');
    expect(within(sidebar()).getByRole('link', { name: 'Settings' })).toHaveAttribute('data-active', 'true');
    for (const page of ['Health', 'Sync Streams', 'Read Setup']) {
      expect(within(sidebar()).getByRole('link', { name: page })).toBeInTheDocument();
    }
  });

  it('links help and resources from the header', async () => {
    arrangeSupportedService();
    const { user } = renderApp('/instance/settings');
    await expectPage('Settings');

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Help and resources' }));

    const menu = within(await screen.findByRole('menu'));
    expect(menu.getByRole('menuitem', { name: 'Documentation' })).toHaveAttribute('href', 'https://docs.powersync.com');
    expect(menu.getByRole('menuitem', { name: 'GitHub' })).toHaveAttribute('target', '_blank');
  });

  it('copies the dashboard and Service releases from the help menu, for support requests', async () => {
    arrangeSupportedService();
    const { user } = renderApp('/instance/settings');
    await expectPage('Settings');

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Help and resources' }));
    const versions = await screen.findByRole('menuitem', { name: 'Copy Versions' });
    expect(within(versions).getByText(`v${DASHBOARD_VERSION}`)).toBeInTheDocument();
    expect(within(versions).getByText('v1.28.0')).toBeInTheDocument();

    await user.click(versions);

    expect(await screen.findByRole('menuitem', { name: 'Copied' })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      `PowerSync Self-hosted Dashboard v${DASHBOARD_VERSION}, PowerSync Service v1.28.0`
    );
  });

  it('switches the theme from the header’s preferences menu', async () => {
    arrangeSupportedService();
    const { user } = renderApp('/instance/settings');
    await expectPage('Settings');

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Preferences' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Dark' }));

    await waitFor(() => expect(document.documentElement).toHaveClass('dark'));
  });

  it('names the instance by the host clients connect to, and says whether the Service answers', async () => {
    arrangeSupportedService();

    renderApp('/instance/health', { clientUrl: 'https://sync.customer.example' });

    await expectPage('Health');
    const header = within(screen.getByRole('banner'));
    expect(header.getByText('sync.customer.example')).toBeInTheDocument();
    expect(header.getByText('Self-hosted')).toBeInTheDocument();
    expect(await header.findByText('Connected')).toBeInTheDocument();
  });

  it('remembers a collapsed sidebar in this browser', async () => {
    arrangeSupportedService();
    const first = renderApp('/instance/health');
    await expectPage('Health');
    await first.user.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
    first.unmount();

    renderApp('/instance/health');

    await expectPage('Health');
    expect(document.querySelector('[data-slot=sidebar][data-state]')).toHaveAttribute('data-state', 'collapsed');
  });

  it('has no sign-in, account or sign-out', async () => {
    arrangeSupportedService();

    renderApp('/instance/health');

    await expectPage('Health');
    expect(screen.queryByText(/sign (in|out)/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/account/i)).not.toBeInTheDocument();
  });
});

describe('Unsupported Service Version', () => {
  it('replaces every page when the Service reports no version, as releases before the minimum don’t', async () => {
    server.use(onDiagnostics(() => serviceData(supportedDiagnostics({}, { version: null, mode: null }))));

    renderApp('/instance/sync-streams');

    await expectPage('Unsupported Service Version');
    expect(screen.getByText(formatServiceVersion(MINIMUM_SERVICE_VERSION))).toBeInTheDocument();
    expect(screen.getByText('Not reported')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Upgrade Docs/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:/)
    );
    expect(screen.queryByRole('link', { name: 'Sync Streams' })).not.toBeInTheDocument();
    expect(screen.getByText(`Self-hosted Dashboard v${DASHBOARD_VERSION}`)).toBeInTheDocument();
  });

  it('names the detected version below the minimum', async () => {
    server.use(onDiagnostics(() => serviceData(supportedDiagnostics({}, { version: '1.26.0' }))));

    renderApp('/instance/health');

    await expectPage('Unsupported Service Version');
    expect(screen.getByText('v1.26')).toBeInTheDocument();
  });
});

describe('Skipped Service version check', () => {
  const DEV_BUILD = '0.0.0-dev-20261015111918';

  it('runs every page below the minimum, saying in the header that the check is skipped', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({}, { version: DEV_BUILD }))),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onSchema(() => serviceData({ connections: [], defaultSchema: 'public' }))
    );

    const { user } = renderApp('/instance/sync-streams', { skipServiceVersionCheck: true });

    await expectPage('Sync Streams');
    const header = within(screen.getByRole('banner'));
    await user.hover(header.getByLabelText('Unsupported Service Version'));

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(/the Service reports v0\.0\.0-dev-20261015111918/);
    expect(tooltip).toHaveTextContent('POWERSYNC_SKIP_SERVICE_VERSION_CHECK is set');
  });

  it('runs when the Service reports no version', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({}, { version: null }))),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onSchema(() => serviceData({ connections: [], defaultSchema: 'public' }))
    );

    const { user } = renderApp('/instance/health', { skipServiceVersionCheck: true });

    await expectPage('Health');
    await user.hover(within(screen.getByRole('banner')).getByLabelText('Unsupported Service Version'));

    expect(await screen.findByRole('tooltip')).toHaveTextContent('the Service doesn’t report its version');
  });

  it('says the check was skipped in the versions copied for support', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({}, { version: DEV_BUILD }))),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onSchema(() => serviceData({ connections: [], defaultSchema: 'public' }))
    );
    const { user } = renderApp('/instance/settings', { skipServiceVersionCheck: true });
    await expectPage('Settings');

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Help and resources' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Copy Versions' }));

    expect(await screen.findByRole('menuitem', { name: 'Copied' })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(
      `PowerSync Self-hosted Dashboard v${DASHBOARD_VERSION}, PowerSync Service v${DEV_BUILD} (unsupported, version check skipped)`
    );
  });

  it('shows nothing in the header on a supported Service', async () => {
    arrangeSupportedService();

    renderApp('/instance/health', { skipServiceVersionCheck: true });

    await expectPage('Health');
    expect(screen.queryByLabelText('Unsupported Service Version')).not.toBeInTheDocument();
  });
});

describe('Service unreachable', () => {
  it('replaces every page when the proxy can’t reach the Service, without guessing why', async () => {
    server.use(onDiagnostics(() => proxyServiceUnreachable()));

    renderApp('/instance/settings');

    await expectPage('Can’t Reach the PowerSync Service');
    expect(screen.getByText(/its proxy couldn’t connect to the Service at/)).toBeInTheDocument();
    expect(screen.getByText(/POWERSYNC_ADMIN_CA_FILE/)).toBeInTheDocument();
    expect(screen.getByText('HTTP 502 · DASHBOARD_PROXY_SERVICE_UNREACHABLE')).toBeInTheDocument();
    expect(screen.getByText(/^Last checked \d{2}:\d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('shows the troubleshooting after one request, leaving the next check to the interval', async () => {
    let requests = 0;
    server.use(
      onDiagnostics(() => {
        requests++;
        return proxyServiceUnreachable();
      })
    );

    renderApp('/instance/health', { queryClient: createQueryClient() });

    await expectPage('Can’t Reach the PowerSync Service');
    expect(requests).toBe(1);
  });

  it('keeps the troubleshooting on screen while it checks again', async () => {
    server.use(onDiagnostics(() => proxyServiceUnreachable()));
    const { user } = renderApp('/instance/health');
    await expectPage('Can’t Reach the PowerSync Service');

    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      onDiagnostics(async () => {
        await answered;
        return proxyServiceUnreachable();
      })
    );
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    expect(await screen.findByRole('button', { name: 'Checking…' })).toBeDisabled();
    expect(currentPage()).toBe('Can’t Reach the PowerSync Service');
    expect(screen.getByText('HTTP 502 · DASHBOARD_PROXY_SERVICE_UNREACHABLE')).toBeInTheDocument();
    expect(screen.queryByText('Connecting to the PowerSync Service…')).not.toBeInTheDocument();

    answer();
    expect(await screen.findByRole('button', { name: 'Try Again' })).toBeEnabled();
  });

  it('says the token was rejected when the Service refuses it', async () => {
    server.use(onDiagnostics(() => serviceError(401, 'PSYNC_S2101', 'Authentication required')));

    renderApp('/instance/health');

    await expectPage('The PowerSync Service Rejected the Dashboard’s Token');
    expect(screen.getByText('api.tokens', { selector: 'li code' })).toBeInTheDocument();
  });

  it('says the proxy timed out when the Service didn’t answer in time', async () => {
    server.use(
      onDiagnostics(() =>
        serviceError(504, 'DASHBOARD_PROXY_SERVICE_TIMEOUT', 'The PowerSync Service did not respond in time.')
      )
    );

    renderApp('/instance/health');

    await expectPage('The PowerSync Service Didn’t Respond in Time');
  });

  it('doesn’t guess the cause of a gateway error the proxy didn’t write', async () => {
    server.use(onDiagnostics(() => new HttpResponse('<html>Bad Gateway</html>', { status: 502 })));

    renderApp('/instance/health');

    await expectPage('The PowerSync Service Is Unavailable');
    expect(screen.getByText(/can’t tell what, or why/)).toBeInTheDocument();
  });

  it('suggests signing in again when a gateway answers with its own page', async () => {
    server.use(onDiagnostics(() => new HttpResponse('<html>Sign in</html>', { status: 200 })));

    renderApp('/instance/health');

    await expectPage('Unexpected Response');
    expect(screen.getAllByText(/sign-in page/).length).toBeGreaterThan(0);
  });

  it('shows the dashboard once the Service answers again', async () => {
    server.use(onDiagnostics(() => proxyServiceUnreachable()));
    const { user } = renderApp('/instance/health');
    await expectPage('Can’t Reach the PowerSync Service');

    arrangeSupportedService();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));

    await expectPage('Health');
  });

  it('notices the Service going away on a page without diagnostics of its own', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      arrangeSupportedService();
      renderApp('/instance/settings');
      await expectPage('Settings');

      server.use(onDiagnostics(() => proxyServiceUnreachable()));
      await vi.advanceTimersByTimeAsync(61_000);

      expect(await screen.findByText('Lost Contact With the PowerSync Service')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps the last state on screen and says so when a later read fails', async () => {
    arrangeSupportedService();
    const { queryClient } = renderApp('/instance/health');
    await expectPage('Health');

    server.use(onDiagnostics(() => proxyServiceUnreachable()));
    await queryClient.refetchQueries();

    expect(await screen.findByText('Lost Contact With the PowerSync Service')).toBeInTheDocument();
    expect(currentPage()).toBe('Health');
  });
});
