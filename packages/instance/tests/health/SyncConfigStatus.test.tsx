import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SyncConfigStatus } from '../../src/health/sync-config-status/SyncConfigStatus';
import { InstanceUnreachableError } from '../../src/instance-data/InstanceData';
import { instanceDataKeys } from '../../src/instance-data/keys';
import {
  buildDiagnosticsError,
  buildServiceDiagnostics,
  buildSyncConfigDiagnostics,
  createInMemoryInstanceData
} from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

const activeOnly = buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '6' }) });

const statusCards = () => screen.getAllByTestId('sync-config-status-card');

describe('Sync config status', () => {
  it('shows placeholder rows while diagnostics load', () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: activeOnly });

    renderWithInstanceData(<SyncConfigStatus />, { instanceData });

    expect(screen.getByTestId('sync-config-status-loading')).toBeInTheDocument();
  });

  it('shows placeholder rows without requesting while the capability is unknown', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: activeOnly
    });

    renderWithInstanceData(<SyncConfigStatus />, { instanceData });

    expect(screen.getByTestId('sync-config-status-loading')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('explains why diagnostics are unavailable, ahead of the app’s empty description', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: {
        diagnostics: {
          status: 'unavailable',
          reason: 'Data will appear here once you configure a database connection'
        }
      }
    });

    renderWithInstanceData(
      <SyncConfigStatus emptyDescription="Data will appear here once Sync Streams are deployed" />,
      {
        instanceData
      }
    );

    expect(screen.getByText('No data available')).toBeInTheDocument();
    expect(screen.getByText('Data will appear here once you configure a database connection')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('falls back to the app’s empty description when unavailable without a reason', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unavailable' } }
    });

    renderWithInstanceData(
      <SyncConfigStatus emptyDescription="Data will appear here once Sync Streams are deployed" />,
      {
        instanceData
      }
    );

    expect(screen.getByText('Data will appear here once Sync Streams are deployed')).toBeInTheDocument();
  });

  it('shows the app’s empty description when no sync config is active or deploying', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics() });

    renderWithInstanceData(
      <SyncConfigStatus emptyDescription="Data will appear here once Sync Streams are deployed" />,
      {
        instanceData
      }
    );

    expect(await screen.findByText('Data will appear here once Sync Streams are deployed')).toBeInTheDocument();
  });

  it('shows no data, without raising an error, while the instance is unreachable', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new InstanceUnreachableError('The instance isn’t responding right now.'));

    renderWithInstanceData(
      <SyncConfigStatus emptyDescription="Data will appear here once Sync Streams are deployed" />,
      {
        instanceData
      }
    );

    expect(await screen.findByText('No data available')).toBeInTheDocument();
    expect(screen.getByText('Data will appear here once Sync Streams are deployed')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says diagnostics could not be loaded', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new Error('Service unavailable'));

    renderWithInstanceData(<SyncConfigStatus />, { instanceData });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to Load Diagnostics');
    expect(screen.queryByText('No data available')).not.toBeInTheDocument();
  });

  it('shows the deploying version above the active one', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ versionLabel: '6', slotName: 'powersync_abc_6_cafe' }),
        deploying: buildSyncConfigDiagnostics({ slotName: 'powersync_abc_7_beef' })
      })
    });

    renderWithInstanceData(<SyncConfigStatus />, { instanceData });

    await waitFor(() => expect(statusCards()).toHaveLength(2));
    const [deploying, active] = statusCards();
    expect(within(deploying!).getByText('v7')).toBeInTheDocument();
    expect(within(deploying!).getByText('processing')).toBeInTheDocument();
    expect(within(deploying!).getByText('beef')).toBeInTheDocument();
    expect(within(active!).getByText('v6')).toBeInTheDocument();
    expect(within(active!).getByText('active')).toBeInTheDocument();
  });

  it.each([
    { errors: [buildDiagnosticsError({ level: 'warning' })], badge: 'warning' },
    { errors: [buildDiagnosticsError({ level: 'warning' }), buildDiagnosticsError({ level: 'fatal' })], badge: 'error' }
  ])('flags a version with $badge when diagnostics report errors', async ({ errors, badge }) => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ errors }) })
    });

    renderWithInstanceData(<SyncConfigStatus />, { instanceData });

    expect(await screen.findByText(badge)).toBeInTheDocument();
    expect(screen.getByText('active')).toBeInTheDocument();
  });

  it('renders the version and hash through the app’s render props', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: activeOnly });

    renderWithInstanceData(
      <SyncConfigStatus
        renderVersion={({ type, label }) => <a href={`/${type}`}>{label}</a>}
        renderVersionHash={({ status }) => <a href={`/logs/${status.name}`}>{status.versionHash}</a>}
      />,
      { instanceData }
    );

    expect(await screen.findByRole('link', { name: 'v6' })).toHaveAttribute('href', '/active');
    expect(screen.getByRole('link', { name: 'ca77' })).toHaveAttribute(
      'href',
      '/logs/powersync_68c7e2638086a292515d0c15_7_ca77'
    );
  });

  it('moves the latest version link as deployment starts and finishes', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: activeOnly });
    const { queryClient } = renderWithInstanceData(
      <SyncConfigStatus
        renderVersion={({ isLatest, label }) => (isLatest ? <a href="/sync-config">{label}</a> : undefined)}
      />,
      { instanceData }
    );
    expect(await screen.findByRole('link', { name: 'v6' })).toHaveAttribute('href', '/sync-config');

    instanceData.setDiagnostics(
      buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ versionLabel: '6' }),
        deploying: buildSyncConfigDiagnostics({ versionLabel: '7' })
      })
    );
    await queryClient.invalidateQueries({ queryKey: instanceDataKeys.diagnostics(instanceData.instanceId) });

    await waitFor(() => expect(statusCards()).toHaveLength(2));
    expect(screen.getByText('processing')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'v7' })).toHaveAttribute('href', '/sync-config');
    expect(screen.queryByRole('link', { name: 'v6' })).not.toBeInTheDocument();
    expect(screen.getByText('v6')).toBeInTheDocument();

    instanceData.setDiagnostics(buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '7' }) }));
    await queryClient.invalidateQueries({ queryKey: instanceDataKeys.diagnostics(instanceData.instanceId) });

    await waitFor(() => expect(statusCards()).toHaveLength(1));
    expect(screen.getByRole('link', { name: 'v7' })).toHaveAttribute('href', '/sync-config');
    expect(screen.queryByText('v6')).not.toBeInTheDocument();
    expect(screen.getByText('active')).toBeInTheDocument();
  });

  it('hides a cached status while the capability is unknown again', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: activeOnly });
    const { setInstanceData } = renderWithInstanceData(<SyncConfigStatus />, { instanceData });
    await screen.findByText('v6');

    setInstanceData({
      ...instanceData,
      capabilities: { ...instanceData.capabilities, diagnostics: { status: 'unknown' } }
    });

    expect(screen.queryByText('v6')).not.toBeInTheDocument();
    expect(screen.getByTestId('sync-config-status-loading')).toBeInTheDocument();
  });

  it('does not show the previous instance’s status after switching instance', async () => {
    const first = createInMemoryInstanceData({ instanceId: 'instance_a', diagnostics: activeOnly });
    const second = createInMemoryInstanceData({
      instanceId: 'instance_b',
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '99' }) })
    });
    const { setInstanceData } = renderWithInstanceData(<SyncConfigStatus />, { instanceData: first });
    await screen.findByText('v6');

    setInstanceData(second);

    expect(screen.queryByText('v6')).not.toBeInTheDocument();
    expect(await screen.findByText('v99')).toBeInTheDocument();
  });
});
