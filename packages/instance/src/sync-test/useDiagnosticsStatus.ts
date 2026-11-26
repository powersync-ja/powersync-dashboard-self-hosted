import type { SdkIntegration, SyncState } from '@powersync/diagnostics/agent';
import { useEffect, useState } from 'react';

/** The client's sync state as the agent reports it, replayed on subscribe and pushed on every change. */
export function useDiagnosticsStatus(integration: SdkIntegration | null): SyncState | null {
  const [status, setStatus] = useState<SyncState | null>(null);

  useEffect(() => {
    if (!integration) {
      return;
    }
    let isActive = true;
    let unsubscribe: (() => void) | undefined;
    void integration
      .observeEvents((event) => {
        if (event.type === 'status') {
          setStatus(event.payload);
        }
      })
      .then((stop) => {
        if (isActive) {
          unsubscribe = stop;
        } else {
          stop();
        }
      });
    return () => {
      isActive = false;
      unsubscribe?.();
    };
  }, [integration]);

  return integration ? status : null;
}
