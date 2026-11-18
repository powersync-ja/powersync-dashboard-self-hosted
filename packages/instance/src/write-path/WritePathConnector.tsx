/**
 * @fileoverview The backend connector for the chosen Write Backend and SDK, ready to copy
 * @module write-path/WritePathConnector
 */

import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';
import { buildClientSdkSetupFiles } from '../client-sdk-setup/client-sdk-setup-files';
import { ClientSdkSetupFilesViewer } from '../client-sdk-setup/ClientSdkSetupFilesViewer';
import { ClientSdkSetupFilesViewerSkeleton } from '../client-sdk-setup/ClientSdkSetupFilesViewerSkeleton';
import { useConnectorSnippetQuery } from '../client-sdk-setup/data/connector-snippet-query';
import type { ConnectorSnippetId } from '../client-sdk-setup/data/connector-snippets';

interface WritePathConnectorProps {
  snippetId: ConnectorSnippetId;
  languageConfig: ClientSdkLanguageConfig;
}

/** Uses the Client SDK Setup viewer and template query, so both pages show the same file. */
export function WritePathConnector({ snippetId, languageConfig }: WritePathConnectorProps) {
  // Switching SDK keeps the last connector up until the next loads, so the step never flashes a skeleton.
  const connectorQuery = useConnectorSnippetQuery(snippetId, { shouldKeepPrevious: true });

  if (connectorQuery.isError) {
    return <p className="text-sm text-destructive">The connector template could not be loaded.</p>;
  }
  if (connectorQuery.isPending) {
    return <ClientSdkSetupFilesViewerSkeleton />;
  }

  const files = buildClientSdkSetupFiles({ connector: connectorQuery.data, languageConfig });
  // One file, so the viewer updates in place when the SDK changes rather than remounting Monaco.
  return <ClientSdkSetupFilesViewer files={files} defaultFileId="connector" height="fixed" />;
}
