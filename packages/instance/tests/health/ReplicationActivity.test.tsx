import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReplicationActivity } from '../../src/health/replication-activity/ReplicationActivity';
import { InstanceUnreachableError, type ServiceDiagnostics } from '../../src/instance-data/InstanceData';
import { buildServiceDiagnostics, buildSyncConfigDiagnostics, createInMemoryInstanceData } from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

const EMPTY_DESCRIPTION = 'Data will appear here once Sync Streams are deployed';

/** An ISO time this long before now; the extra 30s keeps the two largest units steady during a test. */
const ago = (seconds: number) => new Date(Date.now() - (seconds + 30) * 1_000).toISOString();

/** The value beside a label, including a label wrapped in a tooltip trigger. */
const activity = (label: string) => screen.getByText(label).closest('dt')?.nextElementSibling?.textContent;

/** A source database at `uri` whose active sync config reports `bytes` of its log not yet replicated. */
const withUnreplicatedLog = (uri: string, bytes: number | undefined): ServiceDiagnostics => ({
  ...buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ replicationLagBytes: bytes }) }),
  connections: [{ id: 'connection_1', postgres_uri: uri, connected: true, errors: [] }]
});

describe('Replication activity', () => {
  it.each([
    ['postgresql://db.example/app', 'Unreplicated WAL'],
    ['mysql://mysql.example/inventory', 'Unreplicated Binlog']
  ])('shows the log bytes the active sync config hasn’t replicated for %s', async (uri, label) => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withUnreplicatedLog(uri, 2_500_000) });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(activity(label)).toBe('2.5 MB');
    expect(screen.queryByText(/lag/i)).not.toBeInTheDocument();
  });

  it('shows no unreplicated log row when the Service doesn’t report one', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withUnreplicatedLog('mongodb://m1.example:27017/orders', undefined)
    });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(screen.queryByText(/Unreplicated/)).not.toBeInTheDocument();
  });

  it('shows placeholder rows without requesting while the capability is unknown', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ lastCheckpointTs: ago(60) }) })
    });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    expect(screen.getByTestId('replication-activity-loading')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('shows streaming changes and how long ago the latest change was replicated', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ lastCheckpointTs: ago(3 * 3_600 + 12 * 60) })
      })
    });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(activity('Replication')).toBe('Streaming changes');
    expect(activity('Last Change Replicated')).toBe('3h 12m ago');
    expect(activity('Replicated At')).not.toBe('—');
  });

  it('reads the active version, not the deploying one', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ lastCheckpointTs: ago(4 * 60) }),
        deploying: buildSyncConfigDiagnostics({ isInitialReplicationDone: false, lastCheckpointTs: ago(5) })
      })
    });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(activity('Replication')).toBe('Streaming changes');
    expect(activity('Last Change Replicated')).toBe('4m 30s ago');
  });

  it('shows the initial replication of the first deploy, before any version is active', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        deploying: buildSyncConfigDiagnostics({ isInitialReplicationDone: false })
      })
    });

    renderWithInstanceData(<ReplicationActivity emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(activity('Replication')).toBe('Initial replication');
    expect(activity('Last Change Replicated')).toBe('—');
    expect(activity('Replicated At')).toBe('—');
  });

  it('shows dashes while no change has been replicated yet', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() })
    });

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    await screen.findByTestId('replication-activity');
    expect(activity('Last Change Replicated')).toBe('—');
  });

  it('shows the app’s empty description while no sync config is active or deploying', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics() });

    renderWithInstanceData(<ReplicationActivity emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(await screen.findByText(EMPTY_DESCRIPTION)).toBeInTheDocument();
  });

  it('explains why diagnostics are unavailable, ahead of the app’s empty description', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unavailable', reason: 'Configure a database connection first' } }
    });

    renderWithInstanceData(<ReplicationActivity emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(screen.getByText('Configure a database connection first')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('shows no data, without raising an error, while the instance is unreachable', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new InstanceUnreachableError('The instance isn’t responding right now.'));

    renderWithInstanceData(<ReplicationActivity emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(await screen.findByText(EMPTY_DESCRIPTION)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says diagnostics could not be loaded', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new Error('Service unavailable'));

    renderWithInstanceData(<ReplicationActivity />, { instanceData });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to Load Diagnostics');
  });
});
