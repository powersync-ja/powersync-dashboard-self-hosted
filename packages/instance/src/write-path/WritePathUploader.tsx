/**
 * @fileoverview The mutation uploader for the chosen Write Backend and SDK, ready to copy
 * @module write-path/WritePathUploader
 */

import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';
import { buildClientSdkSetupFiles } from '../client-sdk-setup/client-sdk-setup-files';
import { ClientSdkSetupFilesViewer } from '../client-sdk-setup/ClientSdkSetupFilesViewer';
import { ClientSdkSetupFilesViewerSkeleton } from '../client-sdk-setup/ClientSdkSetupFilesViewerSkeleton';
import { useClientConnectionSnippetQuery } from '../client-sdk-setup/data/client-connection-snippet-query';
import type { ClientConnectionSnippet } from '../client-sdk-setup/data/client-connection-snippets';

interface WritePathUploaderProps {
  snippet: ClientConnectionSnippet;
  languageConfig: ClientSdkLanguageConfig;
}

/** Uses the Read Setup viewer and template query, so both pages show files the same way. */
export function WritePathUploader({ snippet, languageConfig }: WritePathUploaderProps) {
  // Switching SDK keeps the last uploader up until the next loads, so the step never flashes a skeleton.
  const uploaderQuery = useClientConnectionSnippetQuery(snippet, { shouldKeepPrevious: true });

  if (uploaderQuery.isError) {
    return <p className="text-sm text-destructive">The code example could not be loaded.</p>;
  }
  if (uploaderQuery.isPending) {
    return <ClientSdkSetupFilesViewerSkeleton shouldFillHeight />;
  }

  const files = buildClientSdkSetupFiles({ connection: uploaderQuery.data, languageConfig });
  // One file, so the viewer updates in place when the SDK changes rather than remounting Monaco.
  return <ClientSdkSetupFilesViewer files={files} defaultFileId="uploader" height="fill" />;
}
