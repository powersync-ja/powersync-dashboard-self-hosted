import {
  CLIENT_SDKS_OVERVIEW_DOCS_URL,
  type ClientSdkLanguage,
  getClientSdkLanguageConfig,
  useInstanceData
} from '@powersync-dashboard/instance';
import { ClientSdkSetup } from '@powersync-dashboard/instance/client-sdk-setup';
import { Alert, AlertDescription, AlertTitle, PageLayout } from '@powersync-dashboard/ui';
import { TriangleAlert } from 'lucide-react';

interface ClientSdkSetupPageProps {
  language?: ClientSdkLanguage;
  onLanguageChange: (language: ClientSdkLanguage) => void;
}

/**
 * Generated schema and authenticator files for the chosen SDK, filled with the public client URL the
 * container is configured with. The choice lives in the URL, so the Docs button can follow it.
 */
export function ClientSdkSetupPage({ language, onLanguageChange }: ClientSdkSetupPageProps) {
  const { connectionUrls } = useInstanceData();
  const docsUrl = language ? getClientSdkLanguageConfig(language).docsUrl : CLIENT_SDKS_OVERVIEW_DOCS_URL;

  return (
    <PageLayout
      title="Client SDK Setup"
      description="Pick your framework and copy the generated schema and authenticator files into your app."
      docsUrl={docsUrl}>
      {!connectionUrls.client && (
        <Alert>
          <TriangleAlert />
          <AlertTitle>No Client URL Configured</AlertTitle>
          <AlertDescription>
            Set POWERSYNC_CLIENT_URL on the dashboard container to the URL your apps connect to, and the authenticator
            files will include it.
          </AlertDescription>
        </Alert>
      )}
      <ClientSdkSetup initialLanguage={language} onLanguageChange={onLanguageChange} shouldFillHeight />
    </PageLayout>
  );
}
