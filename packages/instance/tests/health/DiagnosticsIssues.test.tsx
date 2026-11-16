import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DiagnosticsIssues } from '../../src/health/issues/DiagnosticsIssues';
import { InstanceUnreachableError } from '../../src/instance-data/InstanceData';
import { instanceDataKeys } from '../../src/instance-data/keys';
import {
  buildDiagnosticsError,
  buildServiceDiagnostics,
  buildSyncConfigDiagnostics,
  createInMemoryInstanceData
} from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

const healthy = buildServiceDiagnostics({ active: buildSyncConfigDiagnostics() });

describe('Diagnostics issues', () => {
  it('shows placeholder rows while diagnostics load', () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: healthy });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(screen.getByTestId('diagnostics-issues-loading')).toBeInTheDocument();
  });

  it('shows placeholder rows without requesting while the capability is unknown', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: healthy
    });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(screen.getByTestId('diagnostics-issues-loading')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('explains why there is nothing to show while diagnostics are unavailable', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unavailable', reason: 'The instance is deprovisioned' } }
    });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(screen.getByText('The instance is deprovisioned')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('reports all clear when diagnostics have no errors', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: healthy });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByText('All clear! No issues to address.')).toBeInTheDocument();
  });

  it('says diagnostics could not be loaded instead of reporting all clear', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(new Error('Service unavailable'));

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to Load Diagnostics');
    expect(screen.getByRole('alert')).toHaveTextContent('Service unavailable');
    expect(screen.queryByText('All clear! No issues to address.')).not.toBeInTheDocument();
  });

  it('says the instance is not responding, without raising an error, while it is unreachable', async () => {
    const instanceData = createInMemoryInstanceData();
    instanceData.failNextDiagnostics(
      new InstanceUnreachableError('Diagnostics will be available once the deployment finishes.')
    );

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByText('Diagnostics will be available once the deployment finishes.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('All clear! No issues to address.')).not.toBeInTheDocument();
  });

  it('keeps showing the last snapshot when a later request fails', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        connectionErrors: [buildDiagnosticsError({ message: 'Connection is slow' })]
      })
    });
    const { queryClient } = renderWithInstanceData(<DiagnosticsIssues />, { instanceData });
    await screen.findByText('Connection is slow');

    instanceData.failNextDiagnostics(new Error('Service unavailable'));
    await queryClient.refetchQueries({ queryKey: instanceDataKeys.diagnostics(instanceData.instanceId) });

    await waitFor(() =>
      expect(queryClient.getQueryState(instanceDataKeys.diagnostics(instanceData.instanceId))?.status).toBe('error')
    );
    expect(screen.getByText('Connection is slow')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('lists deploying, active, and connection issues in that order', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({
          versionLabel: '6',
          errors: [buildDiagnosticsError({ message: 'Active warning' })]
        }),
        deploying: buildSyncConfigDiagnostics({
          slotName: 'powersync_abc_7_beef',
          errors: [buildDiagnosticsError({ level: 'fatal', message: 'Deploy failed' })]
        }),
        connectionErrors: [buildDiagnosticsError({ message: 'Connection is slow' })]
      })
    });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByText('Processing Sync Streams v7: beef')).toBeInTheDocument();
    const titles = screen.getAllByTestId('issue-title').map((title) => title.textContent);
    expect(titles).toEqual([
      'Processing Sync Streams v7: beef',
      'Active Sync Streams v6: ca77',
      'Source Database Connection'
    ]);
    expect(screen.getByText('Deploy failed')).toBeInTheDocument();
    expect(screen.getByText('fatal')).toBeInTheDocument();
  });

  it('uses the instance’s sync config terminology', async () => {
    const instanceData = createInMemoryInstanceData({
      syncConfig: { active: { content: 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n' } },
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ errors: [buildDiagnosticsError()] })
      })
    });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByText('Active Sync Rules v7: ca77')).toBeInTheDocument();
  });

  it('renders the action the app supplies for each issue', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ errors: [buildDiagnosticsError()] }),
        connectionErrors: [buildDiagnosticsError()]
      })
    });

    renderWithInstanceData(
      <DiagnosticsIssues renderIssueAction={(issue) => <a href={`/logs/${issue.source}`}>Logs</a>} />,
      { instanceData }
    );

    const links = await screen.findAllByRole('link', { name: 'Logs' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/logs/active', '/logs/connection']);
  });

  it('offers no action when the app supplies none', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({ connectionErrors: [buildDiagnosticsError()] })
    });

    renderWithInstanceData(<DiagnosticsIssues />, { instanceData });

    expect(await screen.findByText('Source Database Connection')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows new issues when diagnostics update', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: healthy });
    const { queryClient } = renderWithInstanceData(<DiagnosticsIssues />, { instanceData });
    await screen.findByText('All clear! No issues to address.');

    instanceData.setDiagnostics(
      buildServiceDiagnostics({ connectionErrors: [buildDiagnosticsError({ message: 'Connection lost' })] })
    );
    await queryClient.invalidateQueries({ queryKey: instanceDataKeys.diagnostics(instanceData.instanceId) });

    await waitFor(() => expect(screen.getByText('Connection lost')).toBeInTheDocument());
    expect(screen.queryByText('All clear! No issues to address.')).not.toBeInTheDocument();
  });

  it('hides cached issues while the capability is unknown again', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: buildServiceDiagnostics({
        connectionErrors: [buildDiagnosticsError({ message: 'Connection lost' })]
      })
    });
    const { setInstanceData } = renderWithInstanceData(<DiagnosticsIssues />, { instanceData });
    await screen.findByText('Connection lost');

    setInstanceData({
      ...instanceData,
      capabilities: { ...instanceData.capabilities, diagnostics: { status: 'unknown' } }
    });

    expect(screen.queryByText('Connection lost')).not.toBeInTheDocument();
    expect(screen.getByTestId('diagnostics-issues-loading')).toBeInTheDocument();
  });

  it('does not show the previous instance’s issues after switching instance', async () => {
    const first = createInMemoryInstanceData({
      instanceId: 'instance_a',
      diagnostics: buildServiceDiagnostics({
        connectionErrors: [buildDiagnosticsError({ message: 'Instance A issue' })]
      })
    });
    const second = createInMemoryInstanceData({ instanceId: 'instance_b', diagnostics: healthy });
    const { setInstanceData } = renderWithInstanceData(<DiagnosticsIssues />, { instanceData: first });
    await screen.findByText('Instance A issue');

    setInstanceData(second);

    expect(screen.queryByText('Instance A issue')).not.toBeInTheDocument();
    expect(await screen.findByText('All clear! No issues to address.')).toBeInTheDocument();
  });
});
