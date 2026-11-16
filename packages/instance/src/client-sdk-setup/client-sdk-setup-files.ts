/**
 * @fileoverview The files Client SDK setup offers to copy into an app
 * @module client-sdk-setup/client-sdk-setup-files
 */

import type { ClientSdkLanguageConfig } from './client-sdk-languages';

export interface ClientSdkSetupFile {
  id: 'schema' | 'connector';
  label: string;
  code: string;
  /** Monaco language */
  language: string;
  filename: string;
}

/** The generated schema first, then the connector; each only once it has content. */
export function buildClientSdkSetupFiles({
  schema,
  connector,
  languageConfig
}: {
  schema?: { code: string; fileName: string };
  connector?: string;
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
  if (connector) {
    files.push({
      id: 'connector',
      label: languageConfig.connectorFilename,
      code: connector,
      language: languageConfig.snippetLanguage,
      filename: languageConfig.connectorFilename
    });
  }
  return files;
}
