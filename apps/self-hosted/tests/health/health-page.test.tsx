import { buildDiagnosticsError, buildSyncConfigDiagnostics } from '@powersync-dashboard/instance/testing';
import { screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { renderApp } from '../lib/render-app';
import {
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDiagnostics,
  server,
  serviceData,
  supportedDiagnostics
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** The card with this title. */
const card = (title: string) => {
  const element = screen
    .getByText(title, { selector: '[data-slot=card-title]' })
    .closest<HTMLElement>('[data-slot=card]');
  if (!element) {
    throw new Error(`No card titled ${title}`);
  }
  return element;
};

describe('Health', () => {
  it('shows the source database connection parsed from diagnostics, never its URI', async () => {
    const uri = 'postgresql://powersync_role:hunter2@db.internal:5432/app?sslmode=verify-full';
    server.use(
      onDiagnostics(() =>
        serviceData(
          supportedDiagnostics({ connections: [{ id: 'default', postgres_uri: uri, connected: true, errors: [] }] })
        )
      ),
      onCurrentSyncConfig(() => noActiveSyncConfig())
    );

    const { container } = renderApp('/instance/health');

    expect(await screen.findByText('PostgreSQL')).toBeInTheDocument();
    const connection = card('Source Database Connection');
    expect(within(connection).getByText('db.internal')).toBeInTheDocument();
    expect(within(connection).getByText('5432')).toBeInTheDocument();
    expect(within(connection).getByText('app')).toBeInTheDocument();
    expect(within(connection).getByText('Connected')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('hunter2');
    expect(container.innerHTML).not.toContain('sslmode');
  });

  it('shows the issues and the sync config status', async () => {
    server.use(
      onDiagnostics(() =>
        serviceData(
          supportedDiagnostics(
            {
              active_sync_rules: buildSyncConfigDiagnostics({
                versionLabel: '4',
                errors: [buildDiagnosticsError({ level: 'warning', message: 'Client auth accepts no tokens' })]
              })
            },
            { mode: 'config' }
          )
        )
      ),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    expect(await screen.findByText('Client auth accepts no tokens')).toBeInTheDocument();
    expect(within(card('Sync Config Status')).getByRole('link', { name: 'v4' })).toHaveAttribute(
      'href',
      '/instance/sync-streams'
    );
  });

  it('shows the replication lag the Service reports for the active sync config', async () => {
    server.use(
      onDiagnostics(() =>
        serviceData(
          supportedDiagnostics({ active_sync_rules: buildSyncConfigDiagnostics({ replicationLagBytes: 2_500_000 }) })
        )
      ),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    expect(await screen.findByText('2.5 MB')).toBeInTheDocument();
    const lag = card('Replication Lag');
    expect(within(lag).getByText('2.5 MB')).toBeInTheDocument();
  });

  it('explains when the Service doesn’t report replication lag', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({ active_sync_rules: buildSyncConfigDiagnostics() }))),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    expect(await screen.findByText(/reports replication lag only for Postgres and MySQL/)).toBeInTheDocument();
    expect(within(card('Replication Lag')).getByText('No data available')).toBeInTheDocument();
  });

  it('says when replication lag will appear while no sync config is active', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics())),
      onCurrentSyncConfig(() => noActiveSyncConfig())
    );

    renderApp('/instance/health');

    expect(await screen.findByText('Data will appear here once Sync Streams are active')).toBeInTheDocument();
    expect(within(card('Replication Lag')).getByText('No data available')).toBeInTheDocument();
  });
});
