import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook } from '@testing-library/react';
import { TooltipProvider } from '@powersync-dashboard/ui';
import { Fragment, type ReactElement, type ReactNode } from 'react';
import { InstanceDataProvider } from '../../src/instance-data/InstanceDataProvider';
import type { InstanceData } from '../../src/instance-data/InstanceData';

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });

interface RenderOptions {
  instanceData: InstanceData;
  queryClient?: QueryClient;
  /**
   * Mounts the feature afresh when the instance changes, the way an app keys a page by instance.
   * Without it, the feature stays mounted and must follow the switch itself.
   */
  isKeyedByInstance?: boolean;
}

const createWrapper = (getInstanceData: () => InstanceData, queryClient: QueryClient, isKeyedByInstance = false) =>
  function Wrapper({ children }: { children: ReactNode }) {
    const instanceData = getInstanceData();
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <InstanceDataProvider value={instanceData}>
            {isKeyedByInstance ? <Fragment key={instanceData.instanceId}>{children}</Fragment> : children}
          </InstanceDataProvider>
        </TooltipProvider>
      </QueryClientProvider>
    );
  };

/**
 * Renders a shared feature under an `InstanceDataProvider`. `setInstanceData` swaps the adapter
 * value the way a hosting app does when its state changes or the user switches instance.
 */
export function renderWithInstanceData(ui: ReactElement, options: RenderOptions) {
  const queryClient = options.queryClient ?? createQueryClient();
  let instanceData = options.instanceData;
  const Wrapper = createWrapper(() => instanceData, queryClient, options.isKeyedByInstance);
  const rendered = render(ui, { wrapper: Wrapper });

  return {
    ...rendered,
    queryClient,
    setInstanceData(next: InstanceData) {
      instanceData = next;
      rendered.rerender(ui);
    }
  };
}

export function renderHookWithInstanceData<Result>(hook: () => Result, options: RenderOptions) {
  const queryClient = options.queryClient ?? createQueryClient();
  let instanceData = options.instanceData;
  const Wrapper = createWrapper(() => instanceData, queryClient, options.isKeyedByInstance);
  const rendered = renderHook(hook, { wrapper: Wrapper });

  return {
    ...rendered,
    queryClient,
    setInstanceData(next: InstanceData) {
      instanceData = next;
      rendered.rerender();
    }
  };
}
