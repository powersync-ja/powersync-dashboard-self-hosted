/**
 * @fileoverview What the app talks to: the Service and public configuration
 * @module service/SelfHostedServices
 */

import type { SyncRulesMigrator } from '@powersync-dashboard/instance';
import { createContext, type ReactNode, useContext } from 'react';
import { createBrowserDraftStore } from './browser-draft-store';
import { createServiceClient } from './service-client';
import { createServiceInstance, SELF_HOSTED_INSTANCE_ID, type ServiceInstance } from './service-instance-data';

export interface SelfHostedServices {
  /** The Service, with drafts kept in this browser */
  instance: ServiceInstance;
  /** The public URL client SDKs connect to; empty when not configured */
  clientUrl: string;
  /** Whether the app runs below the Minimum Service Version, from runtime configuration */
  skipServiceVersionCheck: boolean;
  /** Where this browser keeps what the dashboard remembers; `undefined` keeps it in memory */
  storage?: Storage;
}

export interface SelfHostedServicesOptions {
  clientUrl: string;
  /** Off by default */
  skipServiceVersionCheck?: boolean;
  loadSyncRulesMigrator: () => Promise<SyncRulesMigrator>;
  /** The dashboard's origin; the page's own by default */
  baseUrl?: string;
  /** Where drafts persist; in memory, lost on reload, without it */
  storage?: Storage;
  /** Where other tabs' draft changes are announced */
  events?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

export const createSelfHostedServices = ({
  clientUrl,
  skipServiceVersionCheck = false,
  loadSyncRulesMigrator,
  baseUrl,
  storage,
  events
}: SelfHostedServicesOptions): SelfHostedServices => ({
  instance: createServiceInstance({
    client: createServiceClient({ baseUrl }),
    drafts: createBrowserDraftStore({ instanceId: SELF_HOSTED_INSTANCE_ID, storage, events }),
    clientUrl,
    loadSyncRulesMigrator
  }),
  clientUrl,
  skipServiceVersionCheck,
  storage
});

const SelfHostedServicesContext = createContext<SelfHostedServices | undefined>(undefined);

interface SelfHostedServicesProviderProps {
  services: SelfHostedServices;
  children: ReactNode;
}

export function SelfHostedServicesProvider({ services, children }: SelfHostedServicesProviderProps) {
  return <SelfHostedServicesContext value={services}>{children}</SelfHostedServicesContext>;
}

export function useSelfHostedServices(): SelfHostedServices {
  const services = useContext(SelfHostedServicesContext);
  if (!services) {
    throw new Error('useSelfHostedServices must be used within a SelfHostedServicesProvider');
  }
  return services;
}
