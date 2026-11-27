import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useClientConnectionSnippetQuery } from '../../src/client-sdk-setup/data/client-connection-snippet-query';
import type { ClientConnectionSnippet } from '../../src/client-sdk-setup/data/client-connection-snippets';
import { instanceDataKeys } from '../../src/instance-data/keys';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

const TYPESCRIPT_AUTHENTICATOR: ClientConnectionSnippet = {
  kind: 'authenticator',
  id: 'custom/typescript',
  fileName: 'PowerSyncAuthenticator.ts'
};
const DART_AUTHENTICATOR: ClientConnectionSnippet = {
  kind: 'authenticator',
  id: 'custom/dart',
  fileName: 'lib/powersync_authenticator.dart'
};

describe('useClientConnectionSnippetQuery', () => {
  it('fills the template with the client URL of the instance shown, loading it only once', async () => {
    const rendered = renderHookWithInstanceData(() => useClientConnectionSnippetQuery(TYPESCRIPT_AUTHENTICATOR), {
      instanceData: createInMemoryInstanceData({ connectionUrls: { client: 'https://first.example.com' } })
    });
    await waitFor(() => expect(rendered.result.current.data?.code).toContain('https://first.example.com'));

    rendered.setInstanceData(
      createInMemoryInstanceData({
        instanceId: 'instance_2',
        connectionUrls: { client: 'https://second.example.com' }
      })
    );

    expect(rendered.result.current.data?.code).toContain('https://second.example.com');
    expect(rendered.result.current.data?.code).not.toContain('https://first.example.com');
    expect(
      rendered.queryClient
        .getQueryCache()
        .findAll({ queryKey: instanceDataKeys.clientConnectionSnippet('authenticator', 'custom/typescript') })
    ).toHaveLength(1);
  });

  it('shows nothing from the previous template while the next one loads', async () => {
    let snippet = TYPESCRIPT_AUTHENTICATOR;
    const rendered = renderHookWithInstanceData(() => useClientConnectionSnippetQuery(snippet), {
      instanceData: createInMemoryInstanceData()
    });
    await waitFor(() => expect(rendered.result.current.data).toBeDefined());

    snippet = DART_AUTHENTICATOR;
    rendered.rerender();

    expect(rendered.result.current.data).toBeUndefined();
    expect(rendered.result.current.isPending).toBe(true);
    await waitFor(() => expect(rendered.result.current.data?.code).toContain('PowerSyncDatabase'));
  });

  it('keeps the previous template under its own file name while the next one loads', async () => {
    let snippet = TYPESCRIPT_AUTHENTICATOR;
    const rendered = renderHookWithInstanceData(
      () => useClientConnectionSnippetQuery(snippet, { shouldKeepPrevious: true }),
      { instanceData: createInMemoryInstanceData() }
    );
    await waitFor(() => expect(rendered.result.current.data).toBeDefined());

    snippet = DART_AUTHENTICATOR;
    rendered.rerender();

    expect(rendered.result.current.data?.snippet).toEqual(TYPESCRIPT_AUTHENTICATOR);
    await waitFor(() => expect(rendered.result.current.data?.snippet).toEqual(DART_AUTHENTICATOR));
  });
});
