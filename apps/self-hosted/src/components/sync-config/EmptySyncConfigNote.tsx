import { syncConfigTerm, useSyncConfigFormat } from '@powersync-dashboard/instance';
import { Alert, AlertDescription, AlertTitle } from '@powersync-dashboard/ui';
import { ArrowUpDown } from 'lucide-react';

/** Shown before the first deployment, while the editor offers a template to start from. */
export function EmptySyncConfigNote() {
  const syncConfigFormat = useSyncConfigFormat();
  const term = syncConfigTerm(syncConfigFormat);

  return (
    <Alert>
      <ArrowUpDown />
      <AlertTitle>No {term} Deployed Yet</AlertTitle>
      <AlertDescription>
        {term} define what subsets of data from your source database can be synced to clients.
        {syncConfigFormat === 'sync-streams' &&
          ' Clients subscribe to a Sync Stream to sync it, or you can make a Sync Stream "auto subscribe" so every client syncs it by default.'}
      </AlertDescription>
    </Alert>
  );
}
