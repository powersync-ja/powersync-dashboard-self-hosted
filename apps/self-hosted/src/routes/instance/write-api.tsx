import { createFileRoute } from '@tanstack/react-router';
import { WriteApiPage } from '~/components/write-api/WriteApiPage';

export const Route = createFileRoute('/instance/write-api')({
  component: WriteApiPage
});
