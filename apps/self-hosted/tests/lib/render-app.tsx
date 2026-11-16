import type { SyncRulesMigrator } from '@powersync-dashboard/instance';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routeTree } from '~/routeTree.gen';
import { createSelfHostedServices, SelfHostedServicesProvider } from '~/service/SelfHostedServices';
import { MemoryStorage } from './memory-storage';
import { DASHBOARD_ORIGIN } from './service-mocks';

const IDENTITY_MIGRATOR: SyncRulesMigrator = {
  syncRulesToSyncStreams: (source) => ({ type: 'success', result: source })
};

export interface RenderAppOptions {
  /** Browser storage, kept across renders to stand for a reload */
  storage?: Storage;
  clientUrl?: string;
  skipServiceVersionCheck?: boolean;
  /** Defaults to one that never retries, so a failure shows at once */
  queryClient?: QueryClient;
}

/**
 * Renders the whole app at `path`, as a direct navigation or a refresh there would: the real
 * router, services and Service adapter, with only the Service's responses arranged (msw).
 */
export function renderApp(
  path: string,
  {
    storage = new MemoryStorage(),
    clientUrl = 'https://sync.example.com',
    skipServiceVersionCheck = false,
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  }: RenderAppOptions = {}
) {
  const services = createSelfHostedServices({
    baseUrl: DASHBOARD_ORIGIN,
    clientUrl,
    skipServiceVersionCheck,
    storage,
    loadSyncRulesMigrator: async () => IDENTITY_MIGRATOR
  });
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });

  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <SelfHostedServicesProvider services={services}>
        <RouterProvider router={router} />
      </SelfHostedServicesProvider>
    </QueryClientProvider>
  );

  return { ...rendered, router, queryClient, storage, user: userEvent.setup() };
}
