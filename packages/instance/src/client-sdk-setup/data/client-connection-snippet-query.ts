/**
 * @fileoverview An authenticator or uploader template, filled with the instance's client URL
 * @module client-sdk-setup/data/client-connection-snippet-query
 */

import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import {
  type ClientConnectionSnippet,
  fillClientConnectionSnippet,
  loadClientConnectionSnippet
} from './client-connection-snippets';

export const clientConnectionSnippetQueryOptions = (snippet: ClientConnectionSnippet) =>
  queryOptions({
    queryKey: instanceDataKeys.clientConnectionSnippet(snippet.kind, snippet.id),
    queryFn: async () => ({ snippet, template: await loadClientConnectionSnippet(snippet) }),
    // Templates ship with the app, so a loaded one never changes.
    staleTime: Infinity
  });

/**
 * Loads the template once, whichever instance asks, and fills in the client URL of the instance
 * shown. A different template shows nothing until it has loaded, unless `shouldKeepPrevious` keeps
 * the last one on screen meanwhile. Either way the client URL is the current instance's, since
 * `select` runs on the kept template too. The data carries its own snippet, so a kept template is
 * shown under its own file name rather than the next one's.
 */
export const useClientConnectionSnippetQuery = (
  snippet: ClientConnectionSnippet,
  { shouldKeepPrevious = false }: { shouldKeepPrevious?: boolean } = {}
) => {
  const { connectionUrls } = useInstanceData();
  return useQuery({
    ...clientConnectionSnippetQueryOptions(snippet),
    select: ({ snippet: loaded, template }) => ({
      snippet: loaded,
      code: fillClientConnectionSnippet(template, connectionUrls.client)
    }),
    placeholderData: shouldKeepPrevious ? keepPreviousData : undefined
  });
};
