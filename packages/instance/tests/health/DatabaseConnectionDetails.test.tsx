import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DatabaseConnectionDetails } from '../../src/health/database-connection/DatabaseConnectionDetails';
import { InstanceUnreachableError, type ServiceDiagnostics } from '../../src/instance-data/InstanceData';
import { buildServiceDiagnostics, buildSyncConfigDiagnostics, createInMemoryInstanceData } from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

const withConnection = (uri: string, isConnected = true): ServiceDiagnostics => ({
  ...buildServiceDiagnostics(),
  connections: [{ id: 'default', postgres_uri: uri, connected: isConnected, errors: [] }]
});

/** A connection whose active sync config reports `bytes` of its log not yet replicated. */
const withUnreplicatedLog = (uri: string, bytes: number | undefined): ServiceDiagnostics => ({
  ...buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ replicationLagBytes: bytes }) }),
  connections: [{ id: 'connection_1', postgres_uri: uri, connected: true, errors: [] }]
});

const detail = (label: string) => {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.nextElementSibling?.textContent;
};

describe('Database connection details', () => {
  it('shows the parsed type, host, port, database and connection state', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withConnection('postgresql://db.internal.example:5433/app_db')
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('PostgreSQL')).toBeInTheDocument();
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(detail('Host')).toBe('db.internal.example');
    expect(detail('Port')).toBe('5433');
    expect(detail('Database')).toBe('app_db');
  });

  it('never shows the raw URI, its credentials or its query string', async () => {
    const uri = 'postgresql://powersync_role:s3cret-pass@db.internal.example/app_db?sslmode=verify-full&password=leak';
    const instanceData = createInMemoryInstanceData({ diagnostics: withConnection(uri) });

    const { container } = renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    await screen.findByText('PostgreSQL');
    expect(container.textContent).not.toContain(uri);
    expect(container.textContent).not.toContain('powersync_role');
    expect(container.textContent).not.toContain('s3cret-pass');
    expect(container.textContent).not.toContain('sslmode');
    expect(container.textContent).not.toContain('leak');
    expect(container.innerHTML).not.toContain('s3cret-pass');
  });

  it('shows the default port when the URI names none', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withConnection('mysql://mysql.example/inventory')
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('MySQL')).toBeInTheDocument();
    expect(detail('Port')).toBe('3306 (default)');
  });

  it('lists every host of a MongoDB replica set', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withConnection('mongodb://app:pw@m1.example:27017,m2.example:27018/orders?replicaSet=rs0')
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('MongoDB')).toBeInTheDocument();
    expect(detail('Host')).toBe('m1.example, m2.example');
    expect(detail('Port')).toBe('27017, 27018');
    expect(detail('Database')).toBe('orders');
  });

  it('shows no port for a MongoDB SRV record, which resolves its own', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withConnection('mongodb+srv://cluster0.example.mongodb.net/orders?retryWrites=true')
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('MongoDB')).toBeInTheDocument();
    expect(detail('Host')).toBe('cluster0.example.mongodb.net');
    expect(detail('Port')).toBe('—');
    expect(detail('Database')).toBe('orders');
  });

  it('shows a connection the Service cannot reach as not connected', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withConnection('mssql://sql.example:1433/sales', false)
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('SQL Server')).toBeInTheDocument();
    expect(screen.getByText('Not Connected')).toBeInTheDocument();
  });

  it('shows dashes, never the value, for a URI it cannot read', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withConnection('user:secret@@@') });

    const { container } = renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('Unknown')).toBeInTheDocument();
    expect(detail('Host')).toBe('—');
    expect(container.textContent).not.toContain('secret');
  });

  it.each([
    ['an unencoded slash in the password', 'mongodb://app:12/34@m1.example:27017/orders'],
    ['an unencoded question mark in the password', 'mongodb://app:12?34@m1.example:27017/orders'],
    ['an unencoded hash in the password', 'postgresql://app:12#34@db.example:5432/app']
  ])('shows dashes, never part of the credentials, for a URI with %s', async (_case, uri) => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withConnection(uri) });

    const { container } = renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('Unknown')).toBeInTheDocument();
    expect(detail('Host')).toBe('—');
    expect(detail('Port')).toBe('—');
    expect(container.textContent).not.toMatch(/app|12|34/);
  });

  it.each([
    ['postgresql://db.example/app', 'PostgreSQL', 'Unreplicated WAL'],
    ['mysql://mysql.example/inventory', 'MySQL', 'Unreplicated Binlog']
  ])('shows the log bytes the active sync config hasn’t replicated for %s', async (uri, type, label) => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withUnreplicatedLog(uri, 2_500_000) });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText(type)).toBeInTheDocument();
    expect(screen.getByText(label).closest('dt')?.nextElementSibling?.textContent).toBe('2.5 MB');
    expect(screen.queryByText(/lag/i)).not.toBeInTheDocument();
  });

  it('shows no unreplicated log row when the Service doesn’t report one', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: withUnreplicatedLog('mongodb://m1.example:27017/orders', undefined)
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('MongoDB')).toBeInTheDocument();
    expect(screen.queryByText(/Unreplicated/)).not.toBeInTheDocument();
  });

  it('explains when the Service has no source database connection', async () => {
    const instanceData = createInMemoryInstanceData({
      diagnostics: { connections: [] }
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('No source database connection is configured')).toBeInTheDocument();
  });

  it('shows placeholder rows without requesting while the capability is unknown', () => {
    const instanceData = createInMemoryInstanceData({
      capabilities: { diagnostics: { status: 'unknown' } },
      diagnostics: withConnection('postgresql://db.example/app')
    });

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(screen.getByTestId('database-connection-loading')).toBeInTheDocument();
    expect(instanceData.diagnosticsRequestCount).toBe(0);
  });

  it('shows no details while the instance is unreachable', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withConnection('postgresql://db.example/app') });
    instanceData.failNextDiagnostics(new InstanceUnreachableError());

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    expect(await screen.findByText('No data available')).toBeInTheDocument();
  });

  it('shows the error when diagnostics fail', async () => {
    const instanceData = createInMemoryInstanceData({ diagnostics: withConnection('postgresql://db.example/app') });
    instanceData.failNextDiagnostics(new Error('The Service answered with an error.'));

    renderWithInstanceData(<DatabaseConnectionDetails />, { instanceData });

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('The Service answered with an error.')).toBeInTheDocument();
  });
});
