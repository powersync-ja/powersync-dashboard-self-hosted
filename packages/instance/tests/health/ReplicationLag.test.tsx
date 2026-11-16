import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReplicationLag } from '../../src/health/replication-lag/ReplicationLag';
import { InstanceUnreachableError } from '../../src/instance-data/InstanceData';
import { buildServiceDiagnostics, buildSyncConfigDiagnostics, createInMemoryInstanceData } from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

const EMPTY_DESCRIPTION = 'Data will appear here once Sync Streams are active';

const withActiveLag = (replicationLagBytes?: number) =>
  buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ replicationLagBytes }) });

describe('Replication lag', () => {
  it('shows placeholder rows without requesting while the capability is unknown', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: withActiveLag(2_048)
    });

    renderWithInstanceData(<ReplicationLag />, { instanceData });

    expect(screen.getByTestId('replication-lag-loading')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [2_048, '2.05 KB'],
    [1_234_567, '1.23 MB'],
    [3_500_000_000, '3.5 GB']
  ])('shows %i bytes of lag as %s', async (lagBytes, readable) => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withActiveLag(lagBytes) });

    renderWithInstanceData(<ReplicationLag />, { instanceData });

    expect(await screen.findByTestId('replication-lag')).toHaveTextContent(readable);
  });

  it('reads the active version’s lag, not the deploying one’s', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ replicationLagBytes: 4_000 }),
        deploying: buildSyncConfigDiagnostics({ replicationLagBytes: 9_000_000 })
      })
    });

    renderWithInstanceData(<ReplicationLag />, { instanceData });

    expect(await screen.findByText('4 KB')).toBeInTheDocument();
    expect(screen.queryByText('9 MB')).not.toBeInTheDocument();
  });

  it('explains when the Service doesn’t report lag for the active version', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withActiveLag(undefined) });

    renderWithInstanceData(<ReplicationLag emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(await screen.findByText('No data available')).toBeInTheDocument();
    expect(screen.getByText(/reports replication lag only for Postgres and MySQL/)).toBeInTheDocument();
    expect(screen.queryByText(EMPTY_DESCRIPTION)).not.toBeInTheDocument();
  });

  it('shows the app’s empty description while no sync config is active', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ deploying: buildSyncConfigDiagnostics({ replicationLagBytes: 10 }) })
    });

    renderWithInstanceData(<ReplicationLag emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(await screen.findByText(EMPTY_DESCRIPTION)).toBeInTheDocument();
  });

  it('explains why diagnostics are unavailable, ahead of the app’s empty description', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unavailable', reason: 'Configure a database connection first' } }
    });

    renderWithInstanceData(<ReplicationLag emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(screen.getByText('Configure a database connection first')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('shows no data, without raising an error, while the instance is unreachable', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new InstanceUnreachableError('The instance isn’t responding right now.'));

    renderWithInstanceData(<ReplicationLag emptyDescription={EMPTY_DESCRIPTION} />, { instanceData });

    expect(await screen.findByText(EMPTY_DESCRIPTION)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says diagnostics could not be loaded', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new Error('Service unavailable'));

    renderWithInstanceData(<ReplicationLag />, { instanceData });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to Load Diagnostics');
  });
});
