import { describe, expect, it } from 'vitest';
import { CLIENT_SDK_LANGUAGE_CONFIGS } from '../../src/client-sdk-setup/client-sdk-languages';
import {
  CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER,
  fillConnectorSnippet,
  loadConnectorSnippet
} from '../../src/client-sdk-setup/data/connector-snippets';

/** Every generic connector explains fetchCredentials and uploadData against the same docs pages. */
const SHARED_DOCS = [
  'https://docs.powersync.com/configuration/auth/overview',
  'https://docs.powersync.com/configuration/auth/development-tokens',
  'https://docs.powersync.com/configuration/app-backend/client-side-integration#when-uploaddata-is-called',
  'https://docs.powersync.com/handling-writes/writing-client-changes',
  'https://docs.powersync.com/handling-writes/handling-write-validation-errors'
];

/** Docs sections that moved. The old paths still redirect, but the snippets should not rely on that. */
const RETIRED_DOCS_PATHS = ['docs.powersync.com/installation/', 'docs.powersync.com/client-sdk-references/'];

const genericSnippets = [...new Set(CLIENT_SDK_LANGUAGE_CONFIGS.map((language) => language.genericSnippet))];
const supabaseSnippets = [
  ...new Set(
    CLIENT_SDK_LANGUAGE_CONFIGS.flatMap((language) => (language.supabaseSnippet ? [language.supabaseSnippet] : []))
  )
];

describe('connector snippets', () => {
  describe.each(genericSnippets)('%s', (snippetId) => {
    it('takes the instance URL in exactly one place', async () => {
      const snippet = await loadConnectorSnippet(snippetId);
      expect(snippet.split(CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER)).toHaveLength(2);
    });

    it('links to the shared docs pages', async () => {
      const snippet = await loadConnectorSnippet(snippetId);
      for (const url of SHARED_DOCS) {
        expect(snippet).toContain(url);
      }
    });

    it('completes the transaction it uploads', async () => {
      await expect(loadConnectorSnippet(snippetId)).resolves.toMatch(/complete\(/i);
    });
  });

  it.each([...genericSnippets, ...supabaseSnippets])('%s links to current docs pages', async (snippetId) => {
    const snippet = await loadConnectorSnippet(snippetId);
    for (const retiredPath of RETIRED_DOCS_PATHS) {
      expect(snippet).not.toContain(retiredPath);
    }
  });

  it('fills in the client URL wherever a template takes it', () => {
    const template = `${CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER}\n${CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER}`;

    expect(fillConnectorSnippet(template, 'https://client.example.com')).toBe(
      'https://client.example.com\nhttps://client.example.com'
    );
  });

  it('keeps the placeholder when the app doesn’t know the client URL', () => {
    expect(fillConnectorSnippet(CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER, '')).toBe(
      CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER
    );
  });
});
