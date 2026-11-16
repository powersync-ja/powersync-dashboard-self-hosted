/**
 * @fileoverview Connects the app to the PowerSync Service, or explains why it can't
 * @module service/ServiceConnection
 *
 * Diagnostics decide what the whole app shows (`useServiceGate`): the Service unreachable state when
 * they can't be read, the Unsupported Service Version state below the Minimum Service Version unless
 * the operator skips the check, and otherwise the app, with shared features reading through the
 * Service adapter.
 */

import { InstanceDataProvider } from '@powersync-dashboard/instance';
import { createContext, type ReactNode, useContext } from 'react';
import { ServiceUnreachable } from '~/components/service-status/ServiceUnreachable';
import { StatusScreenLoading } from '~/components/service-status/StatusScreen';
import { UnsupportedServiceVersion } from '~/components/service-status/UnsupportedServiceVersion';
import { useSelfHostedServices } from './SelfHostedServices';
import type { ServiceAssessment } from './service-status';
import { SERVICE_RETRY_INTERVAL_MS, useServiceGate } from './useServiceGate';

export interface ServiceConnectionState extends Omit<ServiceAssessment, 'canRun'> {
  /** Why the latest diagnostics read failed while the last snapshot is still shown */
  refreshError: Error | null;
}

const ServiceConnectionContext = createContext<ServiceConnectionState | undefined>(undefined);

/** The connected Service's status, for the shell and pages around shared features. */
export function useServiceConnection(): ServiceConnectionState {
  const state = useContext(ServiceConnectionContext);
  if (!state) {
    throw new Error('useServiceConnection must be used within a ServiceConnection');
  }
  return state;
}

interface ServiceConnectionProps {
  children: ReactNode;
}

/** Shows the app only while the Service answers diagnostics and is supported. */
export function ServiceConnection({ children }: ServiceConnectionProps) {
  const { instance } = useSelfHostedServices();
  const gate = useServiceGate();

  switch (gate.state) {
    case 'connecting':
      return <StatusScreenLoading />;
    case 'unreachable':
      return (
        <ServiceUnreachable
          error={gate.failure}
          checkedAt={gate.checkedAt}
          retryIntervalMs={SERVICE_RETRY_INTERVAL_MS}
          isRetrying={gate.isRetrying}
          onRetry={gate.retry}
        />
      );
    case 'unsupported':
      return (
        <UnsupportedServiceVersion
          compatibility={gate.compatibility}
          isRetrying={gate.isRetrying}
          onRetry={gate.retry}
        />
      );
    case 'connected': {
      const { status, compatibility, isVersionCheckSkipped } = gate.assessment;
      return (
        <ServiceConnectionContext
          value={{ status, compatibility, isVersionCheckSkipped, refreshError: gate.refreshError }}>
          <InstanceDataProvider value={instance.snapshot({ status })}>{children}</InstanceDataProvider>
        </ServiceConnectionContext>
      );
    }
  }
}
