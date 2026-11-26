import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Kbd
} from '@powersync-dashboard/ui';
import { useBlocker, type RegisteredRouter } from '@tanstack/react-router';

interface LeaveSyncDiagnosticsDialogProps {
  /** Who the connected client syncs as. */
  subject: string;
  searchIdentity?: (search: object) => string;
}

/**
 * Asks before the page is left while a client is connected, since leaving disconnects it. The toolbar
 * renders it, and shows only while connected, so it holds nothing up otherwise. Closing or reloading the
 * tab is not asked about: the database stays in the browser, so connecting as the same user again
 * carries on from it.
 */
export function LeaveSyncDiagnosticsDialog({ subject, searchIdentity }: LeaveSyncDiagnosticsDialogProps) {
  const { status, proceed, reset } = useBlocker<RegisteredRouter, true>({
    // A new path leaves the page, and so does a change of who it was opened for from the Logs page, which
    // starts the page afresh. No other search change does: the header's Connect drawer, for one, opens by one.
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname || searchIdentity?.(current.search) !== searchIdentity?.(next.search),
    enableBeforeUnload: false,
    withResolver: true
  });

  return (
    <AlertDialog open={status === 'blocked'}>
      {/* The dialog is open for as long as the navigation is held, so Escape has to let go of it to close. */}
      <AlertDialogContent onEscapeKeyDown={() => reset?.()}>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave Sync Test?</AlertDialogTitle>
          <AlertDialogDescription>
            Leaving this page disconnects the client syncing as <Kbd>{subject}</Kbd>. Reconnecting as a different user
            clears its local data.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => reset?.()}>Stay</AlertDialogCancel>
          <AlertDialogAction onClick={() => proceed?.()}>Leave and Disconnect</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
