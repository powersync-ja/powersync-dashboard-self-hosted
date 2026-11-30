import { syncConfigTerm, useSyncConfigFormat } from '@powersync-dashboard/instance';
import {
  Separator,
  ShellNavItem,
  ShellSidebar,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu
} from '@powersync-dashboard/ui';
import { createLink } from '@tanstack/react-router';
import { Activity, ArrowDownToLine, ArrowUpDown, ArrowUpFromLine, Gauge, Settings } from 'lucide-react';
import type { ReactNode } from 'react';

const SidebarLink = createLink(ShellNavItem);

interface SidebarSectionProps {
  children: ReactNode;
}

function SidebarSection({ children }: SidebarSectionProps) {
  return (
    <SidebarGroup className="py-0">
      <SidebarGroupContent>
        <SidebarMenu className="gap-0">{children}</SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** The instance's pages. No organizations, projects, team or account. */
export function SelfHostedSidebar() {
  const syncConfigFormat = useSyncConfigFormat();

  return (
    <ShellSidebar>
      <SidebarSection>
        <SidebarLink icon={Activity} title="Health" to="/instance/health" />
      </SidebarSection>
      <Separator className="mx-2 w-auto!" />
      <SidebarSection>
        <SidebarLink icon={ArrowUpDown} title={syncConfigTerm(syncConfigFormat)} to="/instance/sync-streams" />
        <SidebarLink icon={Gauge} title="Sync Test" to="/instance/sync-test" />
        <SidebarLink icon={ArrowDownToLine} title="Read Setup" to="/instance/client-sdk-setup" />
        <SidebarLink icon={ArrowUpFromLine} title="Write Setup" to="/instance/write-endpoint" />
      </SidebarSection>
      <Separator className="mx-2 w-auto!" />
      <SidebarSection>
        <SidebarLink icon={Settings} title="Settings" to="/instance/settings" />
      </SidebarSection>
    </ShellSidebar>
  );
}
