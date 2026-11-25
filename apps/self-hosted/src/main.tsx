import { QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { createQueryClient } from '~/config/query-client';
import { documentTitle, readRuntimeConfig } from '~/config/runtime-config';
import { routeTree } from '~/routeTree.gen';
import { getBrowserStorage } from '~/service/browser-draft-store';
import { createSelfHostedServices, SelfHostedServicesProvider } from '~/service/SelfHostedServices';
import { loadSyncRulesMigrator } from '~/service/sync-rules-migrator';

const { clientUrl, skipServiceVersionCheck } = readRuntimeConfig(window.__POWERSYNC_DASHBOARD_CONFIG__);
document.title = documentTitle({ clientUrl });
const services = createSelfHostedServices({
  clientUrl,
  skipServiceVersionCheck,
  loadSyncRulesMigrator,
  storage: getBrowserStorage(),
  events: window
});
const queryClient = createQueryClient();

const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SelfHostedServicesProvider services={services}>
        <RouterProvider router={router} />
      </SelfHostedServicesProvider>
    </QueryClientProvider>
  </StrictMode>
);
