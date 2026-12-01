/**
 * @fileoverview The Write Backends a person can choose, and what each one asks of their app
 * @module write-path/write-backends
 */

import type { ClientSdkLanguageConfig } from '../client-sdk-setup/client-sdk-languages';
import type { ClientConnectionSnippet } from '../client-sdk-setup/data/client-connection-snippets';

const WRITE_PATH_DOCS_BASE_URL = 'https://docs.powersync.com/handling-writes/write-path';

export const WRITE_PATH_OVERVIEW_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/overview`;

/** Explains the reference uploader: the URLs and token to fill in, and passing it to connect() */
const REFERENCE_CONNECT_DOCS_URL = `${WRITE_PATH_DOCS_BASE_URL}/reference-write-implementation#connect-your-app`;

const REFERENCE_CLIENT_STEP: WriteBackendStep = {
  text: 'Copy the uploader into your app. It uploads queued mutations to your write endpoint, using the authenticator from Read Setup.',
  docsUrl: REFERENCE_CONNECT_DOCS_URL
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

/** One numbered step: what to do, in a sentence or two, and the docs that explain it */
export interface WriteBackendStep {
  text: string;
  docsUrl: string;
}

export interface WriteBackendConfig {
  key: WriteBackend;
  group: WriteBackendGroup;
  label: string;
  description: string;
  /** A short label beside the title, such as "Most Common" */
  badge?: string;
  /** A trade-off shown on the card at all times, so selecting never changes its height */
  note?: string;
  /** Step 1: what the person does on the backend */
  setupStep: WriteBackendStep & {
    /** A prompt that builds the backend follows the steps */
    hasBackendPrompt?: boolean;
  };
  /** Step 2: what the person does in the app */
  clientStep: WriteBackendStep;
  uploader: WriteBackendUploader;
  /** The reference uploader runs against Supabase here, so it needs the Supabase authenticator rather than the custom one */
  pairsWithSupabaseAuthenticator?: boolean;
}

export const WRITE_BACKEND_CONFIGS: readonly WriteBackendConfig[] = [
  {
    key: 'supabase-postgrest',
    group: 'supabase',
    label: 'Supabase PostgREST',
    description: 'Write to your Supabase tables directly, secured by row level security.',
    badge: 'Most Common',
    note: 'Transactions aren’t atomic.',
    setupStep: {
      text: 'Check that your row level security policies allow your app’s mutations. Supabase applies them through its PostgREST API, so there’s nothing to deploy.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-postgrest`
    },
    clientStep: {
      text: 'Copy the uploader into your app. It writes queued mutations to your Supabase tables, using the Supabase authenticator from Read Setup.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-postgrest#uploader-examples`
    },
    uploader: 'supabase'
  },
  {
    key: 'supabase-edge-function',
    group: 'supabase',
    label: 'Supabase Edge Function',
    description: 'Run the reference write endpoint as a Supabase Edge Function.',
    badge: 'New',
    note: 'Applies each transaction atomically.',
    setupStep: {
      text: 'Deploy the reference write endpoint as an Edge Function in your Supabase project.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-edge-function`
    },
    clientStep: {
      text: 'Copy the uploader into your app. Pass it the Supabase authenticator from Read Setup, and set the write endpoint URL to your Edge Function.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/supabase-edge-function#connect-your-app`
    },
    uploader: 'reference-write-endpoint',
    pairsWithSupabaseAuthenticator: true
  },
  {
    key: 'existing-api',
    group: 'own-backend',
    label: 'Existing API',
    description: 'Upload mutations to an API your backend already has.',
    setupStep: {
      text: 'Make sure your API accepts uploaded mutations and applies them to your source database.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/existing-api#what-your-api-must-do`
    },
    clientStep: {
      text: 'Write a mutation uploader that uploads queued mutations to your API. Your coding agent can write it with the prompt below.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/existing-api#what-uploaddata-must-do`
    },
    uploader: 'none'
  },
  {
    key: 'reference-api',
    group: 'own-backend',
    label: 'Reference Implementation',
    description: 'Deploy our reference write endpoint and customize it for your app.',
    setupStep: {
      text: 'Deploy the reference write endpoint in front of your source database.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/reference-write-implementation`
    },
    clientStep: REFERENCE_CLIENT_STEP,
    uploader: 'reference-write-endpoint'
  },
  {
    key: 'own-stack',
    group: 'own-backend',
    label: 'Own Stack',
    description: 'Build a write endpoint in your own stack that the reference uploader can call.',
    setupStep: {
      text: 'Build a write endpoint that follows the reference API contract. Your coding agent can build it with the prompt below.',
      docsUrl: `${WRITE_PATH_DOCS_BASE_URL}/build-your-own-write-endpoint`,
      hasBackendPrompt: true
    },
    clientStep: REFERENCE_CLIENT_STEP,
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
