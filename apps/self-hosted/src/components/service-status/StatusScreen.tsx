/**
 * @fileoverview The frame for a whole-app state, shown in place of every page
 * @module components/service-status/StatusScreen
 */

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Spinner
} from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import { DASHBOARD_VERSION } from '~/config/dashboard-version';
import { PowerSyncLogo } from '~/components/shell/PowerSyncLogo';

interface StatusScreenProps {
  /** In Title Case */
  title: string;
  /** In sentence case */
  description: ReactNode;
  icon: ReactNode;
  children?: ReactNode;
  /** Actions beside the dashboard version, such as Try Again */
  actions?: ReactNode;
}

export function StatusScreen({ title, description, icon, children, actions }: StatusScreenProps) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <Card className="w-full max-w-2xl" role="main">
        <CardHeader className="gap-4">
          <PowerSyncLogo className="h-6 w-auto self-start" />
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-xl">
              {icon}
              <h1>{title}</h1>
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </CardHeader>
        {children && <CardContent className="space-y-4 text-sm">{children}</CardContent>}
        <CardFooter className="flex items-center justify-between gap-4">
          <span className="text-xs text-foreground-lighter">Self-hosted Dashboard v{DASHBOARD_VERSION}</span>
          {actions}
        </CardFooter>
      </Card>
    </div>
  );
}

/** Shown while the first diagnostics are read. */
export function StatusScreenLoading() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background" role="status">
      <Spinner className="size-6" />
      <p className="text-sm text-foreground-light">Connecting to the PowerSync Service…</p>
    </div>
  );
}
