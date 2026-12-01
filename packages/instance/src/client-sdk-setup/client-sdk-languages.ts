/**
 * @fileoverview The client SDKs Client SDK setup generates files for
 * @module client-sdk-setup/client-sdk-languages
 */

import dotNetIcon from './brands/dot-net.svg';
import flutterIcon from './brands/flutter.svg';
import javascriptIcon from './brands/javascript.svg';
import kotlinIcon from './brands/kotlin.svg';
import reactNativeIcon from './brands/react-native-expo.svg';
import rustIcon from './brands/rust.svg';
import swiftIcon from './brands/swift.svg';
import typescriptIcon from './brands/typescript.svg';
import type { AuthenticatorId, ClientConnectionSnippet, UploaderId } from './data/client-connection-snippets';

export const CLIENT_SDKS_OVERVIEW_DOCS_URL = 'https://docs.powersync.com/client-sdks/overview';
export const CLIENT_SCHEMA_DOCS_URL = 'https://docs.powersync.com/installation/client-side-setup/define-your-schema';
/** What an authenticator does and when the SDK calls it */
export const AUTHENTICATOR_DOCS_URL =
  'https://docs.powersync.com/configuration/app-backend/client-side-integration#authenticator';
/** How PowerSync uses the Supabase session's token */
export const SUPABASE_AUTH_DOCS_URL =
  'https://docs.powersync.com/configuration/auth/supabase-auth#standard-supabase-auth';
/** Queries that rerun when the tables they read change */
export const LIVE_QUERIES_DOCS_URL = 'https://docs.powersync.com/client-sdks/watch-queries';
/** Subscribing to Sync Streams from the app, for streams that don't auto-subscribe */
export const SYNC_STREAMS_CLIENT_USAGE_DOCS_URL = 'https://docs.powersync.com/sync/streams/client-usage';

export const CLIENT_SDK_LANGUAGES = [
  'typescript',
  'dart',
  'dotNet',
  'dotNetClass',
  'javascript',
  'javascriptLegacy',
  'kotlin',
  'react-native',
  'rust',
  'swift'
] as const;

export type ClientSdkLanguage = (typeof CLIENT_SDK_LANGUAGES)[number];

export interface ClientSdkLanguageConfig {
  key: ClientSdkLanguage;
  label: string;
  /** Platform logo shown beside the label in the language dropdown */
  icon: string;
  /** The `@powersync/service-sync-rules` schema generator for this SDK */
  schemaGeneratorKey: string;
  /** Monaco language for the authenticator and uploader files */
  snippetLanguage: string;
  snippets: ClientConnectionSnippets;
  docsUrl: string;
}

/**
 * The docs' authenticator and uploader templates for an SDK. Read Setup shows an
 * authenticator, and the Write Path shows an uploader. The Supabase pair is omitted for SDKs the
 * docs have no Supabase example for; the Supabase toggle is then disabled for them.
 */
export interface ClientConnectionSnippets {
  customAuthenticator: ClientConnectionSnippet;
  supabaseAuthenticator?: ClientConnectionSnippet;
  referenceUploader: ClientConnectionSnippet;
  supabaseUploader?: ClientConnectionSnippet;
}

type SdkOf<Id extends string, Group extends string> = Id extends `${Group}/${infer Sdk}` ? Sdk : never;
type CustomSdk = SdkOf<AuthenticatorId, 'custom'> & SdkOf<UploaderId, 'reference-write-endpoint'>;
type SupabaseSdk = SdkOf<AuthenticatorId, 'supabase'> & SdkOf<UploaderId, 'supabase'>;

/** Names a file the way the docs do, such as `PowerSyncAuthenticator.ts` or `lib/supabase_uploader.dart` */
type SnippetFileName = (owner: 'PowerSync' | 'Supabase', role: 'Authenticator' | 'Uploader') => string;

const pascalCaseFile =
  (extension: string): SnippetFileName =>
  (owner, role) =>
    `${owner}${role}.${extension}`;
const dartFile: SnippetFileName = (owner, role) => `lib/${owner.toLowerCase()}_${role.toLowerCase()}.dart`;
const rustFile: SnippetFileName = (_owner, role) => `src/${role.toLowerCase()}.rs`;

function customSnippets(sdk: CustomSdk, fileName: SnippetFileName): ClientConnectionSnippets {
  return {
    customAuthenticator: {
      kind: 'authenticator',
      id: `custom/${sdk}`,
      fileName: fileName('PowerSync', 'Authenticator')
    },
    referenceUploader: {
      kind: 'uploader',
      id: `reference-write-endpoint/${sdk}`,
      fileName: fileName('PowerSync', 'Uploader')
    }
  };
}

function customAndSupabaseSnippets(sdk: CustomSdk & SupabaseSdk, fileName: SnippetFileName): ClientConnectionSnippets {
  return {
    ...customSnippets(sdk, fileName),
    supabaseAuthenticator: {
      kind: 'authenticator',
      id: `supabase/${sdk}`,
      fileName: fileName('Supabase', 'Authenticator')
    },
    supabaseUploader: { kind: 'uploader', id: `supabase/${sdk}`, fileName: fileName('Supabase', 'Uploader') }
  };
}

export const DEFAULT_CLIENT_SDK_LANGUAGE: ClientSdkLanguage = 'typescript';

export const CLIENT_SDK_LANGUAGE_CONFIGS: readonly ClientSdkLanguageConfig[] = [
  {
    key: 'typescript',
    icon: typescriptIcon,
    label: 'TypeScript',
    schemaGeneratorKey: 'ts',
    snippetLanguage: 'typescript',
    snippets: customAndSupabaseSnippets('typescript', pascalCaseFile('ts')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'dart',
    icon: flutterIcon,
    label: 'Dart',
    schemaGeneratorKey: 'dart',
    snippetLanguage: 'dart',
    snippets: customAndSupabaseSnippets('dart', dartFile),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/flutter'
  },
  {
    key: 'dotNet',
    icon: dotNetIcon,
    label: '.NET',
    schemaGeneratorKey: 'dotNet',
    snippetLanguage: 'csharp',
    snippets: customAndSupabaseSnippets('dotnet', pascalCaseFile('cs')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/dotnet'
  },
  {
    key: 'dotNetClass',
    icon: dotNetIcon,
    label: '.NET (class-based)',
    schemaGeneratorKey: 'dotNetClass',
    snippetLanguage: 'csharp',
    snippets: customAndSupabaseSnippets('dotnet', pascalCaseFile('cs')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/dotnet'
  },
  {
    key: 'javascript',
    icon: javascriptIcon,
    label: 'JavaScript',
    schemaGeneratorKey: 'js',
    snippetLanguage: 'javascript',
    snippets: customAndSupabaseSnippets('javascript', pascalCaseFile('js')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'javascriptLegacy',
    icon: javascriptIcon,
    label: 'JavaScript (legacy syntax)',
    schemaGeneratorKey: 'jsLegacy',
    snippetLanguage: 'javascript',
    snippets: customAndSupabaseSnippets('javascript', pascalCaseFile('js')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'kotlin',
    icon: kotlinIcon,
    label: 'Kotlin',
    schemaGeneratorKey: 'kotlin',
    snippetLanguage: 'kotlin',
    snippets: customAndSupabaseSnippets('kotlin', pascalCaseFile('kt')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/kotlin'
  },
  {
    key: 'react-native',
    icon: reactNativeIcon,
    label: 'React Native',
    schemaGeneratorKey: 'ts',
    snippetLanguage: 'react-native',
    snippets: customAndSupabaseSnippets('react-native', pascalCaseFile('ts')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/react-native-and-expo'
  },
  {
    key: 'rust',
    icon: rustIcon,
    label: 'Rust',
    schemaGeneratorKey: 'rust',
    snippetLanguage: 'rust',
    snippets: customSnippets('rust', rustFile),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/rust'
  },
  {
    key: 'swift',
    icon: swiftIcon,
    label: 'Swift',
    schemaGeneratorKey: 'swift',
    snippetLanguage: 'swift',
    snippets: customAndSupabaseSnippets('swift', pascalCaseFile('swift')),
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/swift'
  }
];

export function isClientSdkLanguage(value: unknown): value is ClientSdkLanguage {
  return CLIENT_SDK_LANGUAGES.some((language) => language === value);
}

export function getClientSdkLanguageConfig(language: ClientSdkLanguage): ClientSdkLanguageConfig {
  return CLIENT_SDK_LANGUAGE_CONFIGS.find((config) => config.key === language) ?? CLIENT_SDK_LANGUAGE_CONFIGS[0]!;
}
