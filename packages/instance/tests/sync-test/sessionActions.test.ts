import type { SdkIntegration } from '@powersync/diagnostics/agent';
import { describe, expect, it, vi } from 'vitest';
import { withSessionActions } from '../../src/sync-test/sessionActions';

/** Methods on the prototype, as the real agent class has them, so a wrapper that spreads the agent fails. */
function fakeAgent() {
  const methods = {
    runQuery: vi.fn(),
    getSchema: vi.fn(),
    getInfo: vi.fn(),
    observeEvents: vi.fn(),
    action: vi.fn(async () => {}),
    close: vi.fn(async () => {})
  } satisfies SdkIntegration;
  const agent: typeof methods = Object.create(methods);
  return agent;
}

describe('withSessionActions', () => {
  it('sends Clear & re-sync to the session owner instead of clearing the database in place', async () => {
    const agent = fakeAgent();
    const onClearData = vi.fn(async () => {});
    const served = withSessionActions(agent, { isLegacyCheckpointMode: () => false, onClearData });

    await served.action({ action: 'clearData' });

    expect(onClearData).toHaveBeenCalledOnce();
    expect(agent.action).not.toHaveBeenCalled();
  });

  it('refuses Sync now on a service without checkpoint requests, naming the version it needs', async () => {
    const agent = fakeAgent();
    const served = withSessionActions(agent, { isLegacyCheckpointMode: () => true, onClearData: vi.fn() });

    await expect(served.action({ action: 'requestCheckpoint' })).rejects.toThrow('1.24.0');
    expect(agent.action).not.toHaveBeenCalled();
  });

  it('passes every other call to the agent', async () => {
    const agent = fakeAgent();
    const served = withSessionActions(agent, { isLegacyCheckpointMode: () => false, onClearData: vi.fn() });

    await served.action({ action: 'requestCheckpoint' });
    await served.close();

    expect(agent.action).toHaveBeenCalledWith({ action: 'requestCheckpoint' });
    expect(agent.close).toHaveBeenCalledOnce();
  });
});
