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

  it('lays out the source database connection, replication activity and sync config status in that order', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({ active_sync_rules: buildSyncConfigDiagnostics() }))),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    await screen.findByTestId('replication-activity');
    const titles = screen
      .getAllByText(/./, { selector: '[data-slot=card-title]' })
      .map((title) => title.textContent)
      .filter((title) => title !== 'Issues');
    expect(titles).toEqual(['Source Database Connection', 'Replication Activity', 'Sync Config Status']);
    expect(screen.queryByText('Replication Lag')).not.toBeInTheDocument();
  });

  it('shows when the active sync config last replicated a change', async () => {
    const lastCheckpointTs = new Date(Date.now() - (4 * 60 + 30) * 1_000).toISOString();
    server.use(
      onDiagnostics(() =>
        serviceData(supportedDiagnostics({ active_sync_rules: buildSyncConfigDiagnostics({ lastCheckpointTs }) }))
      ),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    const activity = within(await screen.findByTestId('replication-activity'));
    expect(activity.getByText('Streaming changes')).toBeInTheDocument();
    expect(activity.getByText('4m 30s ago')).toBeInTheDocument();
  });

  it('shows the WAL the active sync config hasn’t replicated under replication activity', async () => {
    server.use(
      onDiagnostics(() =>
        serviceData(
          supportedDiagnostics({ active_sync_rules: buildSyncConfigDiagnostics({ replicationLagBytes: 2_500_000 }) })
        )
      ),
      onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
    );

    renderApp('/instance/health');

    expect(await screen.findByText('Unreplicated WAL')).toBeInTheDocument();
    expect(within(card('Replication Activity')).getByText('2.5 MB')).toBeInTheDocument();
    expect(within(card('Source Database Connection')).queryByText('2.5 MB')).not.toBeInTheDocument();
  });

  it('says when replication activity will appear while no sync config is deployed', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics())),
      onCurrentSyncConfig(() => noActiveSyncConfig())
    );

    renderApp('/instance/health');

    expect(await screen.findAllByText('Data will appear here once Sync Streams are deployed')).not.toHaveLength(0);
    expect(within(card('Replication Activity')).getByText('No data available')).toBeInTheDocument();
    expect(screen.queryByText(/Unreplicated/)).not.toBeInTheDocument();
  });
});
