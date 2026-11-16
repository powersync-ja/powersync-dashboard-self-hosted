import { createFileRoute } from '@tanstack/react-router';
import { SyncConfigPage } from '~/components/sync-config/SyncConfigPage';

export const Route = createFileRoute('/instance/sync-streams')({
  component: SyncConfigPage
});
