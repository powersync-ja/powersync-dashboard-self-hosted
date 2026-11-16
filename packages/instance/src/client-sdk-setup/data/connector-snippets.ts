/**
 * @fileoverview Backend connector templates, one per client SDK and auth setup
 * @module client-sdk-setup/data/connector-snippets
 *
 * Each template is bundled as its own chunk and loaded when a person picks it.
 */

/** Marks where a template takes the instance's client URL. */
export const CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER = '[Your PowerSync instance URL or self-hosted endpoint]';

const loadText = (module: Promise<{ default: string }>) => module.then((loaded) => loaded.default);

const CONNECTOR_SNIPPET_LOADERS = {
  'generic-dart': () => loadText(import('./snippets/GenericDart.txt?raw')),
  'generic-dotnet': () => loadText(import('./snippets/GenericDotnet.txt?raw')),
  'generic-javascript': () => loadText(import('./snippets/GenericJavaScript.txt?raw')),
  'generic-kotlin': () => loadText(import('./snippets/GenericKotlin.txt?raw')),
  'generic-react-native': () => loadText(import('./snippets/GenericReactNative.txt?raw')),
  'generic-rust': () => loadText(import('./snippets/GenericRust.txt?raw')),
  'generic-swift': () => loadText(import('./snippets/GenericSwift.txt?raw')),
  'generic-typescript': () => loadText(import('./snippets/GenericTypeScript.txt?raw')),
  'supabase-dart': () => loadText(import('./snippets/SupabaseDart.txt?raw')),
  'supabase-dotnet': () => loadText(import('./snippets/SupabaseDotnet.txt?raw')),
  'supabase-javascript': () => loadText(import('./snippets/SupabaseJavaScript.txt?raw')),
  'supabase-kotlin': () => loadText(import('./snippets/SupabaseKotlin.txt?raw')),
  'supabase-react-native': () => loadText(import('./snippets/SupabaseReactNative.txt?raw')),
  'supabase-swift': () => loadText(import('./snippets/SupabaseSwift.txt?raw')),
  'supabase-typescript': () => loadText(import('./snippets/SupabaseTypeScript.txt?raw'))
} satisfies Record<string, () => Promise<string>>;

export type ConnectorSnippetId = keyof typeof CONNECTOR_SNIPPET_LOADERS;

export const loadConnectorSnippet = (snippetId: ConnectorSnippetId): Promise<string> =>
  CONNECTOR_SNIPPET_LOADERS[snippetId]();

/**
 * Fills a template with the instance's client URL. Without one the placeholder stays, so the
 * snippet still says what belongs there.
 */
export const fillConnectorSnippet = (template: string, clientUrl: string) =>
  clientUrl ? template.replaceAll(CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER, clientUrl) : template;
