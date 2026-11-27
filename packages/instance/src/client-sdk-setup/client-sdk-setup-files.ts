/**
 * @fileoverview The files Client SDK setup offers to copy into an app
 * @module client-sdk-setup/client-sdk-setup-files
 */

import type { ClientSdkLanguageConfig } from './client-sdk-languages';
import type { ClientConnectionSnippet } from './data/client-connection-snippets';

export interface ClientSdkSetupFile {
  id: 'schema' | ClientConnectionSnippet['kind'];
  label: string;
  code: string;
  /** Monaco language */
  language: string;
  filename: string;
}

/** The generated schema first, then the authenticator or uploader; each only once it has content. */
export function buildClientSdkSetupFiles({
  schema,
  connection,
  languageConfig
}: {
  schema?: { code: string; fileName: string };
  connection?: { snippet: ClientConnectionSnippet; code: string };
  languageConfig: ClientSdkLanguageConfig;
}): ClientSdkSetupFile[] {
  const files: ClientSdkSetupFile[] = [];
  if (schema?.code) {
    files.push({
      id: 'schema',
      label: schema.fileName,
      code: schema.code,
      language: languageConfig.schemaGeneratorKey,
      filename: schema.fileName
    });
  }
  if (connection?.code) {
    files.push({
      id: connection.snippet.kind,
      label: connection.snippet.fileName,
      code: connection.code,
      language: languageConfig.snippetLanguage,
      filename: connection.snippet.fileName
    });
  }
  return files;
}
