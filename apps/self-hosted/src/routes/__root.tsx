import '@powersync-dashboard/ui/styles/globals.css';

import { Button, ThemeProvider, Toaster } from '@powersync-dashboard/ui';
import { createRootRoute, Link, Outlet } from '@tanstack/react-router';

export const Route = createRootRoute({
  component: RootComponent,
  notFoundComponent: NotFound
});

function RootComponent() {
  return (
    <ThemeProvider>
      <Toaster />
      <Outlet />
    </ThemeProvider>
  );
}

function NotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background p-6">
      <h1 className="text-xl font-semibold">Page Not Found</h1>
      <Button variant="outline" asChild>
        <Link to="/instance/health">Go to Health</Link>
      </Button>
    </div>
  );
}
