import { preloadWritePathDiagrams } from '@powersync-dashboard/instance';
import { createFileRoute } from '@tanstack/react-router';
import { WriteApiPage } from '~/components/write-api/WriteApiPage';

export const Route = createFileRoute('/instance/write-api')({
  // Runs on hover too (defaultPreload: 'intent'), so the diagrams are usually in by the time the page shows.
  loader: preloadWritePathDiagrams,
  component: WriteApiPage
});
