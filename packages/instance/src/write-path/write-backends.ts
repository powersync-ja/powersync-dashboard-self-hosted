/**
 * @fileoverview The Write Backends a person can choose, and what each one asks of their app
 * @module write-path/write-backends
 */

import type { ConnectorSnippetId } from '../client-sdk-setup/data/connector-snippets';
import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';

const WRITE_PATH_DOCS_BASE_URL = 'https://docs.powersync.com/handling-writes/write-path';

export const WRITE_PATH_OVERVIEW_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/overview`;
export const CHOOSING_WRITE_BACKEND_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/choosing-your-implementation`;

export const WRITE_BACKENDS = [
  'supabase-postgrest',
  'supabase-edge-function',
  'existing-api',
  'reference-api',
  'own-stack'
] as const;

export type WriteBackend = (typeof WRITE_BACKENDS)[number];

/** The client connector a Write Backend works with; `none` means a prompt adapts the person's own. */
export type WriteBackendConnector = 'generic' | 'supabase' | 'none';

/** The question each group answers: is the source database Supabase, or behind a backend of your own? */
export type WriteBackendGroup = 'supabase' | 'own-backend';

export interface WriteBackendNote {
  text: string;
  /** `success` for a strength worth choosing it for, `muted` for a limitation */
  tone: 'success' | 'muted';
}

export interface WriteBackendConfig {
  key: WriteBackend;
  group: WriteBackendGroup;
  label: string;
  description: string;
  /** A short label beside the title, such as "Most Common" */
  badge?: string;
  /** A trade-off shown on the card at all times, so selecting never changes its height */
  note?: WriteBackendNote;
  /** The docs page for building this backend */
  docsUrl: string;
  docsLabel: string;
  /** Step 1 shows a prompt that builds the backend instead of only the docs link */
  hasBackendPrompt: boolean;
  connector: WriteBackendConnector;
}

export const WRITE_BACKEND_CONFIGS: readonly WriteBackendConfig[] = [
  {
    key: 'supabase-postgrest',
    group: 'supabase',
    label: 'Supabase PostgREST',
    description: 'Write straight to Supabase tables with the Supabase client, secured by row level security.',
    badge: 'Most Common',
    note: { text: 'Transactions aren’t atomic.', tone: 'muted' },
    docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-postgrest`,
    docsLabel: 'Supabase PostgREST',
    hasBackendPrompt: false,
    connector: 'supabase'
  },
  {
    key: 'supabase-edge-function',
    group: 'supabase',
    label: 'Supabase Edge Function',
    description: 'Run the reference write API as a Supabase Edge Function.',
    badge: 'New',
    note: { text: 'Applies each transaction atomically.', tone: 'success' },
    docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-edge-function`,
    docsLabel: 'Supabase Edge Function',
    hasBackendPrompt: false,
    connector: 'generic'
  },
  {
    key: 'existing-api',
    group: 'own-backend',
    label: 'Existing API',
    description: 'Upload changes to an API your backend already has.',
    docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/existing-api`,
    docsLabel: 'Use Your Existing API',
    hasBackendPrompt: false,
    connector: 'none'
  },
  {
    key: 'reference-api',
    group: 'own-backend',
    label: 'Reference API',
    description: 'Deploy the PowerSync reference write API in front of your database.',
    docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/reference-write-implementation`,
    docsLabel: 'Reference Write Implementation',
    hasBackendPrompt: false,
    connector: 'generic'
  },
  {
    key: 'own-stack',
    group: 'own-backend',
    label: 'Own Stack',
    description: 'Build a new write API in your own stack that the reference connector can call.',
    docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/build-your-own-write-api`,
    docsLabel: 'Build Your Own Write API',
    hasBackendPrompt: true,
    connector: 'generic'
  }
];

export function isWriteBackend(value: unknown): value is WriteBackend {
  return WRITE_BACKENDS.some((backend) => backend === value);
}

export function getWriteBackendConfig(backend: WriteBackend): WriteBackendConfig {
  return WRITE_BACKEND_CONFIGS.find((config) => config.key === backend) ?? WRITE_BACKEND_CONFIGS[0]!;
}

export type WritePathConnectorChoice =
  | { kind: 'none' }
  | { kind: 'snippet'; snippetId: ConnectorSnippetId; isSupabaseFallback: boolean };

/**
 * The connector to show for a Write Backend and SDK. An SDK without a Supabase connector gets the
 * generic one, flagged so the page can say why.
 */
export function resolveWritePathConnector(
  backend: WriteBackendConfig,
  language: ClientSdkLanguageConfig
): WritePathConnectorChoice {
  if (backend.connector === 'none') {
    return { kind: 'none' };
  }
  if (backend.connector === 'supabase') {
    return language.supabaseSnippet
      ? { kind: 'snippet', snippetId: language.supabaseSnippet, isSupabaseFallback: false }
      : { kind: 'snippet', snippetId: language.genericSnippet, isSupabaseFallback: true };
  }
  return { kind: 'snippet', snippetId: language.genericSnippet, isSupabaseFallback: false };
}
