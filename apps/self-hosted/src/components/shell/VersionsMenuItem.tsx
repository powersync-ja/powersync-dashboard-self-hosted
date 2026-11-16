import { copyToClipboard, DropdownMenuItem, DropdownMenuSeparator } from '@powersync-dashboard/ui';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { DASHBOARD_VERSION } from '~/config/dashboard-version';
import { useServiceConnection } from '~/service/ServiceConnection';
import { describeVersions } from './versions';

const COPIED_FEEDBACK_MS = 2_000;

/** The dashboard and Service releases, for a support request. Choosing it copies both. */
export function VersionsMenuItem() {
  const { status, isVersionCheckSkipped } = useServiceConnection();
  const [hasCopied, setHasCopied] = useState(false);

  const handleSelect = async (event: Event) => {
    // Keeps the menu open, so the check mark confirms the copy.
    event.preventDefault();
    try {
      await copyToClipboard(describeVersions(status, isVersionCheckSkipped));
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), COPIED_FEEDBACK_MS);
    } catch (error) {
      console.error('Failed to copy the versions', error);
    }
  };

  const Icon = hasCopied ? Check : Copy;

  return (
    <>
      <DropdownMenuItem
        aria-label={hasCopied ? 'Copied' : 'Copy Versions'}
        className="cursor-pointer justify-between"
        onSelect={(event) => void handleSelect(event)}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs">
          <dt className="text-muted-foreground">Dashboard</dt>
          <dd className="font-mono">v{DASHBOARD_VERSION}</dd>
          <dt className="text-muted-foreground">Service</dt>
          <dd className="font-mono">{status.version ? `v${status.version}` : 'Unknown'}</dd>
        </dl>
        <Icon className="size-4" />
      </DropdownMenuItem>
      <DropdownMenuSeparator />
    </>
  );
}
