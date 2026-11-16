import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '~/components/settings/SettingsPage';

export const Route = createFileRoute('/instance/settings')({
  component: SettingsPage
});
