import { type ClientSdkLanguage, isClientSdkLanguage } from '@powersync-dashboard/instance';
import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { ClientSdkSetupPage } from '~/components/client-sdk-setup/ClientSdkSetupPage';

const clientSdkSetupSearch = z.object({
  language: z.custom<ClientSdkLanguage>(isClientSdkLanguage).optional().catch(undefined)
});

export const Route = createFileRoute('/instance/client-sdk-setup')({
  validateSearch: (search) => clientSdkSetupSearch.parse(search),
  component: ClientSdkSetupRoute
});

function ClientSdkSetupRoute() {
  const { language } = Route.useSearch();
  const navigate = Route.useNavigate();

  const handleLanguageChange = (nextLanguage: ClientSdkLanguage) => {
    void navigate({ search: { language: nextLanguage }, replace: true });
  };

  return <ClientSdkSetupPage language={language} onLanguageChange={handleLanguageChange} />;
}
