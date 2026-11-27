/**
 * @fileoverview The Write Backends a person can choose, and what each one asks of their app
 * @module write-path/write-backends
 */

import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';
import type { ClientConnectionSnippet } from '../client-sdk-setup/data/client-connection-snippets';
import { referenceWriteImplementationDiagram, supabaseEdgeFunctionDiagram } from './write-path-diagrams';

const WRITE_PATH_DOCS_BASE_URL = 'https://docs.powersync.com/handling-writes/write-path';

export const WRITE_PATH_OVERVIEW_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/overview`;

/** How to get the Supabase session's token into PowerSync, for SDKs without a Supabase authenticator example */
export const SUPABASE_AUTH_DOCS_URL = 'https://docs.powersync.com/configuration/auth/supabase-auth';

/** Explains the reference uploader Step 2 shows: the URLs and token to fill in, and passing it to connect() */
const REFERENCE_CONNECT_DOCS_LINK: WriteBackendLink = {
  label: 'Connect Your App',
  href: `${WRITE_PATH_DOCS_BASE_URL}/reference-write-implementation#connect-your-app`
};

const SUPABASE_RLS_DOCS_LINK: WriteBackendLink = {
  label: 'Row Level Security',
  href: 'https://supabase.com/docs/guides/database/postgres/row-level-security'
};

export const WRITE_BACKENDS = [
  'supabase-postgrest',
  'supabase-edge-function',
  'existing-api',
  'reference-api',
  'own-stack'
] as const;

export type WriteBackend = (typeof WRITE_BACKENDS)[number];

/** The mutation uploader a Write Backend works with; `none` means a prompt writes the person's own. */
export type WriteBackendUploader = 'reference-write-endpoint' | 'supabase' | 'none';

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

export interface WriteBackendLink {
  label: string;
  href: string;
}

/** Step 1: what the person does on the backend for this Write Backend */
export interface WriteBackendSetupStep {
  title: string;
  description: string;
  links: readonly WriteBackendLink[];
  /**
   * The backend already accepts uploads, so Step 1 has nothing to do and collapses to its header.
   * It stays on the page so the steps keep the intro's numbering.
   */
  isBackendReady?: boolean;
  /** Step 1 shows a prompt that builds the backend */
  hasBackendPrompt?: boolean;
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
  setupStep: WriteBackendSetupStep;
  /** Step 2's description: what the code it shows uploads changes with */
  clientStepDescription: string;
  /** Step 2's docs link: what to do with the uploader or prompt it shows */
  clientStepLink: WriteBackendLink;
  /** The page's diagram switches to this backend's Write Path, when the docs draw one */
  diagram?: WriteBackendDiagram;
  uploader: WriteBackendUploader;
  /** The reference uploader runs against Supabase here, so it needs the Supabase authenticator rather than the custom one */
  pairsWithSupabaseAuthenticator?: boolean;
}

export const WRITE_BACKEND_CONFIGS: readonly WriteBackendConfig[] = [
  {
    key: 'supabase-postgrest',
    group: 'supabase',
    label: 'Supabase PostgREST',
    description: 'Write straight to Supabase tables with the Supabase client, secured by row level security.',
    badge: 'Most Common',
    note: { text: 'Transactions aren’t atomic.', tone: 'muted' },
    setupStep: {
      title: 'Use Supabase as Your Write Endpoint',
      description:
        'Supabase’s PostgREST API applies your uploads directly, so there’s nothing to deploy. Your row level security policies must allow the writes your app makes.',
      links: [
        { label: 'Supabase PostgREST', href: `${WRITE_PATH_DOCS_BASE_URL}/supabase-postgrest` },
        SUPABASE_RLS_DOCS_LINK
      ]
    },
    clientStepDescription: 'The Supabase uploader writes queued mutations to your Supabase tables.',
    clientStepLink: {
      label: 'Uploader Examples',
      href: `${WRITE_PATH_DOCS_BASE_URL}/supabase-postgrest#uploader-examples`
    },
    uploader: 'supabase'
  },
  {
    key: 'supabase-edge-function',
    group: 'supabase',
    label: 'Supabase Edge Function',
    description: 'Run the reference write endpoint as a Supabase Edge Function.',
    badge: 'New',
    note: { text: 'Applies each transaction atomically.', tone: 'success' },
    setupStep: {
      title: 'Deploy the Edge Function',
      description:
        'Deploy the reference write endpoint to your Supabase project. It applies each uploaded transaction atomically, as the signed-in user.',
      links: [
        { label: 'Supabase Edge Function', href: `${WRITE_PATH_DOCS_BASE_URL}/supabase-edge-function` },
        SUPABASE_RLS_DOCS_LINK
      ]
    },
    clientStepDescription: 'The reference uploader uploads queued mutations to your Edge Function.',
    clientStepLink: {
      label: 'Connect Your App',
      href: `${WRITE_PATH_DOCS_BASE_URL}/supabase-edge-function#connect-your-app`
    },
    diagram: {
      src: supabaseEdgeFunctionDiagram,
      alt: 'Your app uploads changes to the reference write endpoint, running as a Supabase Edge Function as the signed-in user. It applies each transaction to Postgres atomically, with row level security, and PowerSync syncs the result back.'
    },
    uploader: 'reference-write-endpoint',
    pairsWithSupabaseAuthenticator: true
  },
  {
    key: 'existing-api',
    group: 'own-backend',
    label: 'Existing API',
    description: 'Upload changes to an API your backend already has.',
    setupStep: {
      title: 'Use Your Existing API',
      description: 'Your API needs to accept uploaded mutations and apply them to your source database.',
      links: [
        { label: 'What Your API Must Do', href: `${WRITE_PATH_DOCS_BASE_URL}/existing-api#what-your-api-must-do` }
      ],
      isBackendReady: true
    },
    clientStepDescription: 'Write a mutation uploader that uploads queued mutations to your API.',
    clientStepLink: {
      label: 'What uploadData() Must Do',
      href: `${WRITE_PATH_DOCS_BASE_URL}/existing-api#what-uploaddata-must-do`
    },
    uploader: 'none'
  },
  {
    key: 'reference-api',
    group: 'own-backend',
    label: 'Reference Implementation',
    description: 'Deploy our reference write endpoint and customize it for your app.',
    setupStep: {
      title: 'Deploy the Reference API',
      description: 'Run PowerSync’s open-source write endpoint in front of your source database.',
      links: [
        { label: 'Reference Write Implementation', href: `${WRITE_PATH_DOCS_BASE_URL}/reference-write-implementation` }
      ]
    },
    clientStepDescription: 'The reference uploader uploads queued mutations to your write endpoint.',
    clientStepLink: REFERENCE_CONNECT_DOCS_LINK,
    diagram: {
      src: referenceWriteImplementationDiagram,
      alt: 'Your app uploads changes through the reference uploader to the reference write endpoint, a Node.js server that verifies the token and applies each transaction to your source database atomically. PowerSync syncs the result back.'
    },
    uploader: 'reference-write-endpoint'
  },
  {
    key: 'own-stack',
    group: 'own-backend',
    label: 'Own Stack',
    description: 'Build a new write endpoint in your own stack that the reference uploader can call.',
    setupStep: {
      title: 'Build Your Write Endpoint',
      description:
        'Build a write endpoint in your own stack that follows the reference API contract, so the reference uploader can call it.',
      links: [
        { label: 'Build Your Own Write Endpoint', href: `${WRITE_PATH_DOCS_BASE_URL}/build-your-own-write-endpoint` }
      ],
      hasBackendPrompt: true
    },
    clientStepDescription: 'The reference uploader uploads queued mutations to your write endpoint.',
    clientStepLink: REFERENCE_CONNECT_DOCS_LINK,
    uploader: 'reference-write-endpoint'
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

export interface WritePathUploaderChoice {
  snippet: ClientConnectionSnippet;
  isSupabaseFallback: boolean;
}

/**
 * The uploader snippet to show for a Write Backend's uploader and an SDK. An SDK without a Supabase
 * uploader gets the reference write endpoint one, flagged so the page can say why. A Write Backend
 * whose uploader is `none` has no snippet; the page shows a prompt instead.
 */
export function resolveWritePathUploader(
  uploader: Exclude<WriteBackendUploader, 'none'>,
  language: ClientSdkLanguageConfig
): WritePathUploaderChoice {
  const { referenceUploader, supabaseUploader } = language.snippets;
  if (uploader === 'supabase') {
    return supabaseUploader
      ? { snippet: supabaseUploader, isSupabaseFallback: false }
      : { snippet: referenceUploader, isSupabaseFallback: true };
  }
  return { snippet: referenceUploader, isSupabaseFallback: false };
}
