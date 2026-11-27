import { describe, expect, it } from 'vitest';
import { CLIENT_SDK_LANGUAGE_CONFIGS } from '../../src/client-sdk-setup/client-sdk-languages';
import {
  type ClientConnectionSnippet,
  fillClientConnectionSnippet,
  loadClientConnectionSnippet,
  SNIPPET_CLIENT_URL_PLACEHOLDER
} from '../../src/client-sdk-setup/data/client-connection-snippets';

// The snippets' wording is Docs Content, tested in the docs repo. These cases cover only what the
// dashboard relies on.

const unique = (snippets: (ClientConnectionSnippet | undefined)[]) => [
  ...new Map(
    snippets
      .filter((snippet): snippet is ClientConnectionSnippet => snippet !== undefined)
      .map((snippet) => [`${snippet.kind}:${snippet.id}`, snippet] as const)
  ).values()
];

const snippets = CLIENT_SDK_LANGUAGE_CONFIGS.map((language) => language.snippets);
const customSnippets = unique(snippets.flatMap((s) => [s.customAuthenticator, s.referenceUploader]));
const supabaseAuthenticators = unique(snippets.map((s) => s.supabaseAuthenticator));
const supabaseUploaders = unique(snippets.map((s) => s.supabaseUploader));
const label = (snippet: ClientConnectionSnippet) => `${snippet.kind} ${snippet.id}`;

describe('client connection snippets', () => {
  it.each(customSnippets.map((snippet) => [label(snippet), snippet] as const))(
    '%s takes the instance URL in exactly one place',
    async (_label, snippet) => {
      const code = await loadClientConnectionSnippet(snippet);
      expect(code.split(SNIPPET_CLIENT_URL_PLACEHOLDER)).toHaveLength(2);
    }
  );

  it.each(supabaseAuthenticators.map((snippet) => [label(snippet), snippet] as const))(
    '%s loads its code',
    async (_label, snippet) => {
      expect(await loadClientConnectionSnippet(snippet)).toMatch(/Authenticator/);
    }
  );

  it.each(supabaseUploaders.map((snippet) => [label(snippet), snippet] as const))(
    '%s loads its code',
    async (_label, snippet) => {
      expect(await loadClientConnectionSnippet(snippet)).toMatch(/Uploader/);
    }
  );

  it('fills in the client URL wherever a template takes it', () => {
    const template = `${SNIPPET_CLIENT_URL_PLACEHOLDER}\n${SNIPPET_CLIENT_URL_PLACEHOLDER}`;

    expect(fillClientConnectionSnippet(template, 'https://client.example.com')).toBe(
      'https://client.example.com\nhttps://client.example.com'
    );
  });

  it('keeps the placeholder when the app doesn’t know the client URL', () => {
    expect(fillClientConnectionSnippet(SNIPPET_CLIENT_URL_PLACEHOLDER, '')).toBe(SNIPPET_CLIENT_URL_PLACEHOLDER);
  });
});
