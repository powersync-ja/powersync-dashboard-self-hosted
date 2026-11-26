import { useState } from 'react';
import { useDeployedSyncConfig } from '../sync-config/data/useDeployedSyncConfig';
import { toConnectionParams, type ConnectionParameter } from './connectionParameters';
import type { DiagnosticsSessionOptions } from './DiagnosticsSession';
import { readStreamDefinitions } from './streamDefinitions';
import type { StreamSubscription } from './streams';
import { useConnectionParameterHints } from './useConnectionParameterHints';
import type { DiagnosticsConnectResult } from './useDiagnosticsSession';

interface SyncTestConnectVariables {
  /** Opens the session: `useDiagnosticsSession`'s connect, with whether the app keeps a subject's local data. */
  connect: (options: DiagnosticsSessionOptions) => Promise<DiagnosticsConnectResult>;
  /** Whether the connect form is showing, the only time its column types are worth reading. */
  isFormShown: boolean;
  /** The parameter rows the form starts with. */
  initialParameters?: ConnectionParameter[];
}

interface SyncTestConnectRequest {
  endpoint: string;
  /** The client token, minted on demand or pasted. Null when it could not be had, which the caller shows. */
  getToken: () => Promise<string | null> | string;
  /** Who the token is for, to label the client and keep their local data apart. */
  subject: string;
  /** Sent in place of the form's rows, such as values already typed elsewhere. */
  params?: Record<string, unknown>;
  /** Sync Streams to subscribe to before the first sync. */
  streams?: StreamSubscription[];
}

/** How a connect ended, or that it never started for want of a token, with the parameters it sent or would have. */
export type SyncTestConnectResult = (DiagnosticsConnectResult | { status: 'no-token' }) & {
  params: Record<string, unknown> | undefined;
};

/**
 * The Sync Test connect form's state and its connect: the parameter rows, the kinds their keys need,
 * and a connect that sends the rows as those kinds with the deployed Sync Streams for DevTools to
 * suggest. Getting the token, and what to do with the result, stay with the page.
 */
export function useSyncTestConnect({ connect, isFormShown, initialParameters = [] }: SyncTestConnectVariables) {
  const { data: syncConfig } = useDeployedSyncConfig();
  const [parameters, setParameters] = useState(initialParameters);
  const [isConnecting, setIsConnecting] = useState(false);
  const { parameterKinds, suggestedKeys, isSchemaPending } = useConnectionParameterHints({ isEnabled: isFormShown });
  // A value sent before its column's type is known could go as the wrong kind, and sync nothing.
  const isWaitingForKinds = parameters.length > 0 && isSchemaPending;

  const handleConnect = async ({
    endpoint,
    getToken,
    subject,
    params = toConnectionParams(parameters, parameterKinds),
    streams
  }: SyncTestConnectRequest): Promise<SyncTestConnectResult> => {
    setIsConnecting(true);
    try {
      const token = await getToken();
      if (!token) {
        return { status: 'no-token', params };
      }
      const result = await connect({
        credentials: { endpoint, token },
        subject,
        params,
        streams,
        // Read once per connect, as compiling the Sync Config is costly.
        streamDefinitions: readStreamDefinitions(syncConfig?.definition)
      });
      return { ...result, params };
    } finally {
      setIsConnecting(false);
    }
  };

  return {
    parameters,
    setParameters,
    parameterKinds,
    suggestedKeys,
    isWaitingForKinds,
    isConnecting,
    connect: handleConnect
  };
}
