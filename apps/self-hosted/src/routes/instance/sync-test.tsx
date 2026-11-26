import { createFileRoute } from '@tanstack/react-router';
import { SyncTestPage } from '~/components/sync-test/SyncTestPage';

export const Route = createFileRoute('/instance/sync-test')({ component: SyncTestPage });
