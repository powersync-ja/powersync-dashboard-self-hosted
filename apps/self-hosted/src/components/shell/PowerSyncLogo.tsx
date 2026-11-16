import { cn } from '@powersync-dashboard/ui';

interface PowerSyncLogoProps {
  className?: string;
}

/** The PowerSync wordmark, in the variant that reads on the current theme. */
export function PowerSyncLogo({ className }: PowerSyncLogoProps) {
  return (
    <>
      <img src="/powersync-logo-light.svg" alt="PowerSync" className={cn('dark:hidden', className)} />
      <img src="/powersync-logo-dark.svg" alt="PowerSync" className={cn('hidden dark:block', className)} />
    </>
  );
}
