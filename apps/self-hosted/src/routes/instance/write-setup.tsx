import { createFileRoute } from '@tanstack/react-router';
import { WriteEndpointPage } from '~/components/write-endpoint/WriteEndpointPage';

export const Route = createFileRoute('/instance/write-setup')({
  component: WriteEndpointPage
});
