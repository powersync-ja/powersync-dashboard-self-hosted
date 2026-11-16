import React from 'react';
import { useWatchSyncConfig } from '../sync-config/data/useWatchSyncConfig';
import type { Capability, InstanceCapabilities, InstanceData } from './InstanceData';

const InstanceDataContext = React.createContext<InstanceData | undefined>(undefined);

/** Why an action is refused when its capability gives no reason of its own. */
const UNAVAILABLE_ACTIONS = {
  validateSyncConfig: 'Validation isn’t available for this instance right now.',
  deploySyncConfig: 'Deploying isn’t available for this instance right now.',
  reprocess: 'Reprocess isn’t available for this instance right now.'
} satisfies Partial<Record<keyof InstanceCapabilities, string>>;

const requireCapability = (capability: Capability, fallbackReason: string) => {
  if (capability.status !== 'available') {
    throw new Error(capability.reason ?? fallbackReason);
  }
};

/**
 * The adapter with every action checked against its capability before it reaches the instance, so
 * a disabled action can't run even when a feature calls it anyway. `unknown` refuses like
 * `unavailable`, since it never implies support.
 */
export const guardInstanceData = (instanceData: InstanceData): InstanceData => {
  const { capabilities } = instanceData;
  return {
    ...instanceData,
    validateSyncConfig: async (content) => {
      requireCapability(capabilities.validateSyncConfig, UNAVAILABLE_ACTIONS.validateSyncConfig);
      return instanceData.validateSyncConfig(content);
    },
    deploySyncConfig: async (content) => {
      requireCapability(capabilities.deploySyncConfig, UNAVAILABLE_ACTIONS.deploySyncConfig);
      return instanceData.deploySyncConfig(content);
    },
    reprocess: async () => {
      requireCapability(capabilities.reprocess, UNAVAILABLE_ACTIONS.reprocess);
      return instanceData.reprocess();
    }
  };
};

export interface InstanceDataProviderProps {
  value: InstanceData;
  children: React.ReactNode;
}

/**
 * Supplies the hosting app's adapter, with its actions guarded, to every shared instance feature
 * beneath it, and keeps the deployed sync config they share current.
 */
export function InstanceDataProvider({ value, children }: InstanceDataProviderProps) {
  // A new value only when the adapter hands over one, so features' effects don't run again.
  const guarded = React.useMemo(() => guardInstanceData(value), [value]);
  useWatchSyncConfig(value);
  return <InstanceDataContext value={guarded}>{children}</InstanceDataContext>;
}

export function useInstanceData(): InstanceData {
  const context = React.useContext(InstanceDataContext);
  if (context === undefined) {
    throw new Error('useInstanceData must be used within an InstanceDataProvider');
  }
  return context;
}
