/**
 * @fileoverview A backend connector template, filled with the instance's client URL
 * @module client-sdk-setup/data/connector-snippet-query
 */

import { queryOptions, useQuery } from '@tanstack/react-query';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import { type ConnectorSnippetId, fillConnectorSnippet, loadConnectorSnippet } from './connector-snippets';

export const connectorSnippetQueryOptions = (snippetId: ConnectorSnippetId) =>
  queryOptions({
    queryKey: instanceDataKeys.connectorSnippet(snippetId),
    queryFn: () => loadConnectorSnippet(snippetId),
    // Templates ship with the app, so a loaded one never changes.
    staleTime: Infinity
  });

/**
 * Loads the template once, whichever instance asks, and fills in the client URL of the instance
 * shown. A different template shows nothing until it has loaded.
 */
export const useConnectorSnippetQuery = (snippetId: ConnectorSnippetId) => {
  const { connectionUrls } = useInstanceData();
  return useQuery({
    ...connectorSnippetQueryOptions(snippetId),
    select: (template) => fillConnectorSnippet(template, connectionUrls.client)
  });
};
