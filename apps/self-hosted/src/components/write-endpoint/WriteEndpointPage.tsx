import { useInstanceData } from '@powersync-dashboard/instance';
import {
  useWritePathSelection,
  WRITE_PATH_OVERVIEW_DOCS_URL,
  WriteBackendSelector,
  WritePathOverview,
  WritePathSteps
} from '@powersync-dashboard/instance/write-path';
import { Alert, AlertDescription, AlertTitle, PageLayout, PromptCard } from '@powersync-dashboard/ui';
import { TriangleAlert } from 'lucide-react';

/**
 * The Write Path guide for this instance. The Service doesn't report client auth, so no Write
 * Backend starts selected; the uploaders take the public client URL the container is configured with.
 */
export function WriteEndpointPage() {
  const { connectionUrls } = useInstanceData();
  const { writeBackend, language, selectWriteBackend, selectLanguage } = useWritePathSelection();

  return (
    <PageLayout
      title="Write Endpoint"
      description="Set up how your app's local mutations reach your source database."
      docsUrl={WRITE_PATH_OVERVIEW_DOCS_URL}>
      {!connectionUrls.client && (
        <Alert>
          <TriangleAlert />
          <AlertTitle>No Client URL Configured</AlertTitle>
          <AlertDescription>
            Set POWERSYNC_CLIENT_URL on the dashboard container to the URL your apps connect to, and the uploaders will
            include it.
          </AlertDescription>
        </Alert>
      )}

      <WritePathOverview writeBackend={writeBackend} />

      <WriteBackendSelector writeBackend={writeBackend} onWriteBackendChange={selectWriteBackend} />

      <WritePathSteps
        writeBackend={writeBackend}
        onWriteBackendChange={selectWriteBackend}
        language={language}
        onLanguageChange={selectLanguage}
        clientUrl={connectionUrls.client}
        renderPrompt={({ id, prompt, description }) => (
          <PromptCard key={id} description={description} prompt={prompt} />
        )}
      />
    </PageLayout>
  );
}
