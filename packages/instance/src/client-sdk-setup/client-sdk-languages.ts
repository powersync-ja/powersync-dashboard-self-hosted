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
import type { ConnectorSnippetId } from './data/connector-snippets';

export const CLIENT_SDKS_OVERVIEW_DOCS_URL = 'https://docs.powersync.com/client-sdks/overview';
export const CLIENT_SCHEMA_DOCS_URL = 'https://docs.powersync.com/installation/client-side-setup/define-your-schema';
export const BACKEND_CONNECTOR_DOCS_URL =
  'https://docs.powersync.com/configuration/app-backend/client-side-integration';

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
  /** Monaco language for the connector file */
  snippetLanguage: string;
  connectorFilename: string;
  genericSnippet: ConnectorSnippetId;
  /** Omitted for SDKs without a Supabase connector; the toggle is then disabled for them. */
  supabaseSnippet?: ConnectorSnippetId;
  docsUrl: string;
}

export const DEFAULT_CLIENT_SDK_LANGUAGE: ClientSdkLanguage = 'typescript';

export const CLIENT_SDK_LANGUAGE_CONFIGS: readonly ClientSdkLanguageConfig[] = [
  {
    key: 'typescript',
    icon: typescriptIcon,
    label: 'TypeScript',
    schemaGeneratorKey: 'ts',
    snippetLanguage: 'typescript',
    connectorFilename: 'PowerSyncConnector.ts',
    genericSnippet: 'generic-typescript',
    supabaseSnippet: 'supabase-typescript',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'dart',
    icon: flutterIcon,
    label: 'Dart',
    schemaGeneratorKey: 'dart',
    snippetLanguage: 'dart',
    connectorFilename: 'lib/powersync.dart',
    genericSnippet: 'generic-dart',
    supabaseSnippet: 'supabase-dart',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/flutter'
  },
  {
    key: 'dotNet',
    icon: dotNetIcon,
    label: '.NET',
    schemaGeneratorKey: 'dotNet',
    snippetLanguage: 'csharp',
    connectorFilename: 'PowerSyncConnector.cs',
    genericSnippet: 'generic-dotnet',
    supabaseSnippet: 'supabase-dotnet',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/dotnet'
  },
  {
    key: 'dotNetClass',
    icon: dotNetIcon,
    label: '.NET (class-based)',
    schemaGeneratorKey: 'dotNetClass',
    snippetLanguage: 'csharp',
    connectorFilename: 'PowerSyncConnector.cs',
    genericSnippet: 'generic-dotnet',
    supabaseSnippet: 'supabase-dotnet',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/dotnet'
  },
  {
    key: 'javascript',
    icon: javascriptIcon,
    label: 'JavaScript',
    schemaGeneratorKey: 'js',
    snippetLanguage: 'javascript',
    connectorFilename: 'PowerSyncConnector.js',
    genericSnippet: 'generic-javascript',
    supabaseSnippet: 'supabase-javascript',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'javascriptLegacy',
    icon: javascriptIcon,
    label: 'JavaScript (legacy syntax)',
    schemaGeneratorKey: 'jsLegacy',
    snippetLanguage: 'javascript',
    connectorFilename: 'PowerSyncConnector.js',
    genericSnippet: 'generic-javascript',
    supabaseSnippet: 'supabase-javascript',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/javascript-web'
  },
  {
    key: 'kotlin',
    icon: kotlinIcon,
    label: 'Kotlin',
    schemaGeneratorKey: 'kotlin',
    snippetLanguage: 'kotlin',
    connectorFilename: 'PowerSync.kt',
    genericSnippet: 'generic-kotlin',
    supabaseSnippet: 'supabase-kotlin',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/kotlin'
  },
  {
    key: 'react-native',
    icon: reactNativeIcon,
    label: 'React Native',
    schemaGeneratorKey: 'ts',
    snippetLanguage: 'react-native',
    connectorFilename: 'PowerSyncConnector.ts',
    genericSnippet: 'generic-react-native',
    supabaseSnippet: 'supabase-react-native',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/react-native-and-expo'
  },
  {
    key: 'rust',
    icon: rustIcon,
    label: 'Rust',
    schemaGeneratorKey: 'rust',
    snippetLanguage: 'rust',
    connectorFilename: 'src/connector.rs',
    genericSnippet: 'generic-rust',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/rust'
  },
  {
    key: 'swift',
    icon: swiftIcon,
    label: 'Swift',
    schemaGeneratorKey: 'swift',
    snippetLanguage: 'swift',
    connectorFilename: 'PowerSyncConnector.swift',
    genericSnippet: 'generic-swift',
    supabaseSnippet: 'supabase-swift',
    docsUrl: 'https://docs.powersync.com/client-sdks/reference/swift'
  }
];

export function isClientSdkLanguage(value: unknown): value is ClientSdkLanguage {
  return CLIENT_SDK_LANGUAGES.some((language) => language === value);
}

export function getClientSdkLanguageConfig(language: ClientSdkLanguage): ClientSdkLanguageConfig {
  return CLIENT_SDK_LANGUAGE_CONFIGS.find((config) => config.key === language) ?? CLIENT_SDK_LANGUAGE_CONFIGS[0]!;
}
