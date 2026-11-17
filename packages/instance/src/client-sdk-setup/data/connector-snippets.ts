/**
 * @fileoverview Backend connector templates, one per client SDK and auth setup
 * @module client-sdk-setup/data/connector-snippets
 *
 * The templates are Docs Content from `@powersync/docs-content`: the docs own them, and the
 * dashboard shows them as published. Each one is bundled as its own chunk and loaded when a person
 * picks it.
 */

import { CONNECTOR_URL_PLACEHOLDER, type ConnectorId } from '@powersync/docs-content';

/** Marks where a generic template takes the instance's client URL. Supabase templates read it from app config. */
export const CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER = CONNECTOR_URL_PLACEHOLDER;

export type ConnectorSnippetId = ConnectorId;

const loadText = (module: Promise<{ default: string }>) => module.then((loaded) => loaded.default);

// One static import per ID: Vite can't resolve a template-string import of a package path, and the
// Record type makes a package release that adds or removes an ID fail the typecheck.
const CONNECTOR_SNIPPET_LOADERS: Record<ConnectorSnippetId, () => Promise<string>> = {
  'generic/dart': () => loadText(import('@powersync/docs-content/connectors/generic/dart')),
  'generic/dotnet': () => loadText(import('@powersync/docs-content/connectors/generic/dotnet')),
  'generic/javascript': () => loadText(import('@powersync/docs-content/connectors/generic/javascript')),
  'generic/kotlin': () => loadText(import('@powersync/docs-content/connectors/generic/kotlin')),
  'generic/react-native': () => loadText(import('@powersync/docs-content/connectors/generic/react-native')),
  'generic/rust': () => loadText(import('@powersync/docs-content/connectors/generic/rust')),
  'generic/swift': () => loadText(import('@powersync/docs-content/connectors/generic/swift')),
  'generic/typescript': () => loadText(import('@powersync/docs-content/connectors/generic/typescript')),
  'supabase/dart': () => loadText(import('@powersync/docs-content/connectors/supabase/dart')),
  'supabase/dotnet': () => loadText(import('@powersync/docs-content/connectors/supabase/dotnet')),
  'supabase/javascript': () => loadText(import('@powersync/docs-content/connectors/supabase/javascript')),
  'supabase/kotlin': () => loadText(import('@powersync/docs-content/connectors/supabase/kotlin')),
  'supabase/react-native': () => loadText(import('@powersync/docs-content/connectors/supabase/react-native')),
  'supabase/swift': () => loadText(import('@powersync/docs-content/connectors/supabase/swift')),
  'supabase/typescript': () => loadText(import('@powersync/docs-content/connectors/supabase/typescript'))
};

export const loadConnectorSnippet = (snippetId: ConnectorSnippetId): Promise<string> =>
  CONNECTOR_SNIPPET_LOADERS[snippetId]();

/**
 * Fills a template with the instance's client URL. Without one the placeholder stays, so the
 * snippet still says what belongs there.
 */
export const fillConnectorSnippet = (template: string, clientUrl: string) =>
  clientUrl ? template.replaceAll(CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER, clientUrl) : template;
