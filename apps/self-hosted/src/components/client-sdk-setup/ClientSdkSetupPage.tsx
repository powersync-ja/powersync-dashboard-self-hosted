import {
  CLIENT_SDKS_OVERVIEW_DOCS_URL,
  type ClientSdkLanguage,
  getClientSdkLanguageConfig,
  useInstanceData
} from '@powersync-dashboard/instance';
import { ClientSdkSetup, type ClientSdkNextStepLinks } from '@powersync-dashboard/instance/client-sdk-setup';
import { Alert, AlertDescription, AlertTitle, PageLayout } from '@powersync-dashboard/ui';
import { Link } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { DEVELOPMENT_TOKEN_DOCS_URL } from '~/components/sync-test/SyncTest.constants';

// The dashboard can't issue tokens for a self-hosted Service, so the token step points to the docs.
const NEXT_STEP_LINKS: ClientSdkNextStepLinks = {
  renderDevelopmentTokenLink: ({ label, className }) => (
    <a className={className} href={DEVELOPMENT_TOKEN_DOCS_URL} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  ),
  renderWriteSetupLink: ({ label, className }) => (
    <Link className={className} to="/instance/write-setup">
      {label}
    </Link>
  )
};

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
      title="Read Setup"
      description="Sync data from your source database into your app, then read it with live SQL queries."
      docsUrl={docsUrl}>
      {!connectionUrls.client && (
        <Alert>
          <TriangleAlert />
          <AlertTitle>No Instance URL Configured</AlertTitle>
          <AlertDescription>
            Set POWERSYNC_INSTANCE_URL on the dashboard container to the URL your apps connect to, and the authenticator
            files will include it.
          </AlertDescription>
        </Alert>
      )}
      <ClientSdkSetup
        initialLanguage={language}
        onLanguageChange={onLanguageChange}
        shouldFillHeight
        nextStepLinks={NEXT_STEP_LINKS}
      />
    </PageLayout>
  );
}
