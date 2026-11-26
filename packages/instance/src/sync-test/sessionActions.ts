import type { SdkIntegration, StreamDefinition } from '@powersync/diagnostics/agent';
import { LEGACY_CHECKPOINTS_MESSAGE } from './checkpointMode';

/** What a session answers itself rather than passing to the agent. */
interface SessionActions {
  /** Whether the client connected without checkpoint requests, which DevTools' "Sync now" needs. */
  isLegacyCheckpointMode: () => boolean;
  /** Replaces the session with one on an empty database; resolves once the new one is open. */
  onClearData: () => Promise<void>;
  /** The deployed Sync Config's Sync Streams, which the DevTools Streams tab suggests. */
  streamDefinitions?: StreamDefinition[];
}

/**
 * The agent as the DevTools page sees it. Clear & re-sync goes to the session's owner, which deletes
 * the database files rather than the rows, and "Sync now" against a service without checkpoint
 * requests names the version it needs. The client's info also carries the deployed Sync Streams.
 * Every other call goes to the agent, one method at a time, since the agent's methods live on its
 * prototype and a spread copies none of them.
 */
export function withSessionActions(agent: SdkIntegration, actions: SessionActions): SdkIntegration {
  return {
    runQuery: (params) => agent.runQuery(params),
    getSchema: () => agent.getSchema(),
    getInfo: async () => ({ ...(await agent.getInfo()), streamDefinitions: actions.streamDefinitions }),
    observeEvents: (handler) => agent.observeEvents(handler),
    action: (request) => {
      if (request.action === 'clearData') {
        return actions.onClearData();
      }
      if (request.action === 'requestCheckpoint' && actions.isLegacyCheckpointMode()) {
        return Promise.reject(new Error(LEGACY_CHECKPOINTS_MESSAGE));
      }
      return agent.action(request);
    },
    close: () => agent.close()
  };
}
