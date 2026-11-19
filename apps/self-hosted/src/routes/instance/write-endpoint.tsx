import { preloadWritePathDiagrams } from '@powersync-dashboard/instance';
import { createFileRoute } from '@tanstack/react-router';
import { WriteEndpointPage } from '~/components/write-endpoint/WriteEndpointPage';

export const Route = createFileRoute('/instance/write-endpoint')({
  // Runs on hover too (defaultPreload: 'intent'), so the diagrams are usually in by the time the page shows.
  loader: preloadWritePathDiagrams,
  component: WriteEndpointPage
});
