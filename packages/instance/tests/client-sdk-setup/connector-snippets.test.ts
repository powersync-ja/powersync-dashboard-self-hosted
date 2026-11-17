import { describe, expect, it } from 'vitest';
import { CLIENT_SDK_LANGUAGE_CONFIGS } from '../../src/client-sdk-setup/client-sdk-languages';
import {
  CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER,
  fillConnectorSnippet,
  loadConnectorSnippet
} from '../../src/client-sdk-setup/data/connector-snippets';

// The snippets' wording is Docs Content, tested in the docs repo. These cases cover only what the
// dashboard relies on.

const genericSnippets = [...new Set(CLIENT_SDK_LANGUAGE_CONFIGS.map((language) => language.genericSnippet))];
const supabaseSnippets = [
  ...new Set(
    CLIENT_SDK_LANGUAGE_CONFIGS.flatMap((language) => (language.supabaseSnippet ? [language.supabaseSnippet] : []))
  )
];

describe('connector snippets', () => {
  it.each(genericSnippets)('%s takes the instance URL in exactly one place', async (snippetId) => {
    const snippet = await loadConnectorSnippet(snippetId);
    expect(snippet.split(CONNECTOR_SNIPPET_CLIENT_URL_PLACEHOLDER)).toHaveLength(2);
  });

  it.each(supabaseSnippets)('%s loads its code', async (snippetId) => {
    const snippet = await loadConnectorSnippet(snippetId);
    expect(snippet).toMatch(/Connector/);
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
