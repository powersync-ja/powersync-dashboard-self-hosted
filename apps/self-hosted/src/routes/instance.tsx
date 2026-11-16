import { AppShell } from '@powersync-dashboard/ui';
import { createFileRoute, Outlet } from '@tanstack/react-router';
import { SelfHostedHeader } from '~/components/shell/SelfHostedHeader';
import { SelfHostedSidebar } from '~/components/shell/SelfHostedSidebar';
import { ServiceConnectionBanner } from '~/components/shell/ServiceConnectionBanner';
import { ServiceConnection } from '~/service/ServiceConnection';

/**
 * Every page needs the Service: until it answers, and is supported or the operator skips the
 * version check, a whole-app state replaces them.
 */
export const Route = createFileRoute('/instance')({
  component: InstanceLayout
});

function InstanceLayout() {
  return (
    <ServiceConnection>
      <AppShell header={<SelfHostedHeader />} sidebar={<SelfHostedSidebar />}>
        <ServiceConnectionBanner />
        <Outlet />
      </AppShell>
    </ServiceConnection>
  );
}
