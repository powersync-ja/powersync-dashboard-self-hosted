/**
 * @fileoverview Authenticator and mutation uploader templates, one per client SDK and setup
 * @module client-sdk-setup/data/client-connection-snippets
 *
 * The templates are Docs Content from `@powersync/docs-content`: the docs own them, and the
 * dashboard shows them as published. Each one is bundled as its own chunk and loaded when a person
 * picks it.
 *
 * An authenticator connects for downloads only; Client SDK Setup shows it. An uploader adds uploads
 * and replaces the authenticator's download-only connect; the Write Path shows it.
 */

import { type AuthenticatorId, INSTANCE_URL_PLACEHOLDER, type UploaderId } from '@powersync/docs-content';

export type { AuthenticatorId, UploaderId };

/** Marks where a custom authenticator or reference uploader takes the instance's client URL. Supabase templates read it from app config. */
export const SNIPPET_CLIENT_URL_PLACEHOLDER = INSTANCE_URL_PLACEHOLDER;

/** A template and the file name the docs give it, so a copied file matches the docs page */
export type ClientConnectionSnippet =
  | { kind: 'authenticator'; id: AuthenticatorId; fileName: string }
  | { kind: 'uploader'; id: UploaderId; fileName: string };

const loadText = (module: Promise<{ default: string }>) => module.then((loaded) => loaded.default);

// One static import per ID: Vite can't resolve a template-string import of a package path, and the
// Record types make a package release that adds or removes an ID fail the typecheck.
const AUTHENTICATOR_LOADERS: Record<AuthenticatorId, () => Promise<string>> = {
  'custom/dart': () => loadText(import('@powersync/docs-content/authenticators/custom/dart')),
  'custom/dotnet': () => loadText(import('@powersync/docs-content/authenticators/custom/dotnet')),
  'custom/javascript': () => loadText(import('@powersync/docs-content/authenticators/custom/javascript')),
  'custom/kotlin': () => loadText(import('@powersync/docs-content/authenticators/custom/kotlin')),
  'custom/react-native': () => loadText(import('@powersync/docs-content/authenticators/custom/react-native')),
  'custom/rust': () => loadText(import('@powersync/docs-content/authenticators/custom/rust')),
  'custom/swift': () => loadText(import('@powersync/docs-content/authenticators/custom/swift')),
  'custom/typescript': () => loadText(import('@powersync/docs-content/authenticators/custom/typescript')),
  'supabase/dart': () => loadText(import('@powersync/docs-content/authenticators/supabase/dart')),
  'supabase/dotnet': () => loadText(import('@powersync/docs-content/authenticators/supabase/dotnet')),
  'supabase/javascript': () => loadText(import('@powersync/docs-content/authenticators/supabase/javascript')),
  'supabase/kotlin': () => loadText(import('@powersync/docs-content/authenticators/supabase/kotlin')),
  'supabase/react-native': () => loadText(import('@powersync/docs-content/authenticators/supabase/react-native')),
  'supabase/swift': () => loadText(import('@powersync/docs-content/authenticators/supabase/swift')),
  'supabase/typescript': () => loadText(import('@powersync/docs-content/authenticators/supabase/typescript'))
};

const UPLOADER_LOADERS: Record<UploaderId, () => Promise<string>> = {
  'reference-write-endpoint/dart': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/dart')),
  'reference-write-endpoint/dotnet': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/dotnet')),
  'reference-write-endpoint/javascript': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/javascript')),
  'reference-write-endpoint/kotlin': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/kotlin')),
  'reference-write-endpoint/react-native': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/react-native')),
  'reference-write-endpoint/rust': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/rust')),
  'reference-write-endpoint/swift': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/swift')),
  'reference-write-endpoint/typescript': () =>
    loadText(import('@powersync/docs-content/uploaders/reference-write-endpoint/typescript')),
  'supabase/dart': () => loadText(import('@powersync/docs-content/uploaders/supabase/dart')),
  'supabase/dotnet': () => loadText(import('@powersync/docs-content/uploaders/supabase/dotnet')),
  'supabase/javascript': () => loadText(import('@powersync/docs-content/uploaders/supabase/javascript')),
  'supabase/kotlin': () => loadText(import('@powersync/docs-content/uploaders/supabase/kotlin')),
  'supabase/react-native': () => loadText(import('@powersync/docs-content/uploaders/supabase/react-native')),
  'supabase/swift': () => loadText(import('@powersync/docs-content/uploaders/supabase/swift')),
  'supabase/typescript': () => loadText(import('@powersync/docs-content/uploaders/supabase/typescript'))
};

export const loadClientConnectionSnippet = (snippet: ClientConnectionSnippet): Promise<string> =>
  snippet.kind === 'authenticator' ? AUTHENTICATOR_LOADERS[snippet.id]() : UPLOADER_LOADERS[snippet.id]();

/**
 * Fills a template with the instance's client URL. Without one the placeholder stays, so the
 * snippet still says what belongs there.
 */
export const fillClientConnectionSnippet = (template: string, clientUrl: string) =>
  clientUrl ? template.replaceAll(SNIPPET_CLIENT_URL_PLACEHOLDER, clientUrl) : template;
