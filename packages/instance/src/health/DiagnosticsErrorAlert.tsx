import { Alert, AlertDescription, AlertTitle } from '@powersync-dashboard/ui';
import { CircleAlert } from 'lucide-react';

interface DiagnosticsErrorAlertProps {
  error: Error;
}

/** Shown in place of diagnostics that failed to load, so a failure never reads as healthy. */
export function DiagnosticsErrorAlert({ error }: DiagnosticsErrorAlertProps) {
  return (
    <Alert variant="destructive" role="alert">
      <CircleAlert />
      <AlertTitle>Unable to Load Diagnostics</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
    </Alert>
  );
}
