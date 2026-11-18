/**
 * @fileoverview The Write Backends a person can choose, and what each one asks of their app
 * @module write-path/write-backends
 */

import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';
import type { ConnectorSnippetId } from '../client-sdk-setup/data/connector-snippets';
import { referenceWriteImplementationDiagram, supabaseEdgeFunctionDiagram } from './write-path-diagrams';

const WRITE_PATH_DOCS_BASE_URL = 'https://docs.powersync.com/handling-writes/write-path';

export const WRITE_PATH_OVERVIEW_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/overview`;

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

export interface WriteBackendDiagram {
  src: string;
  alt: string;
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
  /** The page's diagram switches to this backend's Write Path, when the docs draw one */
  diagram?: WriteBackendDiagram;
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
    diagram: {
      src: supabaseEdgeFunctionDiagram,
      alt: 'Your app uploads changes to the reference write API, running as a Supabase Edge Function as the signed-in user. It applies each transaction to Postgres atomically, with row level security, and PowerSync syncs the result back.'
    },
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
    diagram: {
      src: referenceWriteImplementationDiagram,
      alt: 'Your app uploads changes through the reference connector to the reference write API, a Node.js server that verifies the token and applies each transaction to your source database atomically. PowerSync syncs the result back.'
    },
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
  const config = WRITE_BACKEND_CONFIGS.find((candidate) => candidate.key === backend);
  if (!config) {
    throw new Error(`No Write Backend config for ${backend}`);
  }
  return config;
}

export interface WritePathConnectorChoice {
  snippetId: ConnectorSnippetId;
  isSupabaseFallback: boolean;
}

/**
 * The connector snippet to show for a Write Backend's connector and an SDK. An SDK without a
 * Supabase connector gets the generic one, flagged so the page can say why. A Write Backend whose
 * connector is `none` has no snippet; the page shows a prompt instead.
 */
export function resolveWritePathConnector(
  connector: Exclude<WriteBackendConnector, 'none'>,
  language: ClientSdkLanguageConfig
): WritePathConnectorChoice {
  if (connector === 'supabase') {
    return language.supabaseSnippet
      ? { snippetId: language.supabaseSnippet, isSupabaseFallback: false }
      : { snippetId: language.genericSnippet, isSupabaseFallback: true };
  }
  return { snippetId: language.genericSnippet, isSupabaseFallback: false };
}
