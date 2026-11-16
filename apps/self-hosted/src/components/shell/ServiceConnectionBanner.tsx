import { Alert, AlertDescription, AlertTitle } from '@powersync-dashboard/ui';
import { CircleAlert } from 'lucide-react';
import { useServiceConnection } from '~/service/ServiceConnection';

/** Shown while diagnostics fail after they last succeeded: the pages keep the last known state. */
export function ServiceConnectionBanner() {
  const { refreshError } = useServiceConnection();
  if (!refreshError) {
    return null;
  }

  return (
    <div className="px-6 pt-4">
      <Alert variant="destructive" role="alert">
        <CircleAlert />
        <AlertTitle>Lost Contact With the PowerSync Service</AlertTitle>
        <AlertDescription>
          {refreshError.message} The dashboard shows the last state it read until the Service answers again.
        </AlertDescription>
      </Alert>
    </div>
  );
}
