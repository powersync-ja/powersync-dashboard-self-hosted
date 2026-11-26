import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { InstanceSchema } from '../../src/instance-data/InstanceData';
import { createConnectionParameter, type ConnectionParameter } from '../../src/sync-test/connectionParameters';
import type { DiagnosticsSessionOptions } from '../../src/sync-test/DiagnosticsSession';
import type { DiagnosticsConnectResult } from '../../src/sync-test/useDiagnosticsSession';
import { useSyncTestConnect } from '../../src/sync-test/useSyncTestConnect';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

const definition = [
  'config:',
  '  edition: 3',
  'streams:',
  '  lists:',
  "    query: SELECT * FROM lists WHERE code = connection.parameter('code')",
  '  list_todos:',
  "    query: SELECT * FROM todos WHERE list_id = subscription.parameter('list_id')",
  ''
].join('\n');

const schema: InstanceSchema = {
  connections: [
    {
      tag: 'default',
      schemas: [
        {
          name: 'public',
          tables: [
            {
              name: 'lists',
              columns: [{ name: 'code', type: 'text', internal_type: 'text', pg_type: 'text', sqlite_type: 2 }]
            }
          ]
        }
      ]
    }
  ]
};

const row = (key: string, value: string): ConnectionParameter => ({ ...createConnectionParameter(key), value });

function renderConnect({ isFormShown = true, initialParameters = [] as ConnectionParameter[] } = {}) {
  const instanceData = createInMemoryInstanceData({ syncConfig: { active: { content: definition } }, schema });
  const connect = vi.fn(
    async (_options: DiagnosticsSessionOptions): Promise<DiagnosticsConnectResult> => ({ status: 'connected' })
  );
  const rendered = renderHookWithInstanceData(
    () => useSyncTestConnect({ connect, isFormShown, initialParameters }),
    { instanceData }
  );
  return { ...rendered, instanceData, connect };
}

const request = { endpoint: 'https://a.test', getToken: () => 'jwt', subject: 'alice' };

describe('useSyncTestConnect', () => {
  it('sends the rows as the kinds their columns need, with the deployed Sync Streams for DevTools to suggest', async () => {
    const { result, connect } = renderConnect({ initialParameters: [row('code', '42')] });
    await waitFor(() => expect(result.current.isWaitingForKinds).toBe(false));
    await waitFor(() => expect(result.current.parameterKinds?.has('code')).toBe(true));

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.connect(request);
    });

    expect(connect).toHaveBeenCalledWith({
      credentials: { endpoint: 'https://a.test', token: 'jwt' },
      subject: 'alice',
      params: { code: '42' },
      streamDefinitions: [
        { name: 'lists', parameters: [] },
        { name: 'list_todos', parameters: ['list_id'] }
      ]
    });
    expect(outcome).toEqual({ status: 'connected', params: { code: '42' } });
    expect(result.current.isConnecting).toBe(false);
  });

  it('sends the given parameters and streams in place of the rows', async () => {
    const { result, connect } = renderConnect({ initialParameters: [row('code', 'ignored')] });
    const streams = [{ name: 'list_todos', params: { list_id: 'l1' } }];

    await act(() => result.current.connect({ ...request, params: { code: 'typed elsewhere' }, streams }));

    expect(connect).toHaveBeenCalledWith(expect.objectContaining({ params: { code: 'typed elsewhere' }, streams }));
  });

  it('waits for the column types only while there are rows to send', async () => {
    const withRows = renderConnect({ initialParameters: [row('code', '42')] });
    expect(withRows.result.current.isWaitingForKinds).toBe(true);
    await waitFor(() => expect(withRows.result.current.isWaitingForKinds).toBe(false));

    const withoutRows = renderConnect();
    expect(withoutRows.result.current.isWaitingForKinds).toBe(false);
  });

  it('reads no column types while the form is not shown', async () => {
    const { result, instanceData } = renderConnect({ isFormShown: false });

    await waitFor(() => expect(result.current.suggestedKeys).toContain('code'));
    expect(instanceData.schemaRequestCount).toBe(0);
  });

  it('opens no session without a token, and says which parameters it would have sent', async () => {
    const { result, connect } = renderConnect({ initialParameters: [row('code', '42')] });

    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.connect({ ...request, getToken: async () => null });
    });

    expect(connect).not.toHaveBeenCalled();
    expect(outcome).toEqual({ status: 'no-token', params: expect.objectContaining({ code: expect.anything() }) });
    expect(result.current.isConnecting).toBe(false);
  });
});
