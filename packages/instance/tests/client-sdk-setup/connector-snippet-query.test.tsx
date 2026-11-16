import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ConnectorSnippetId } from '../../src/client-sdk-setup/data/connector-snippets';
import { useConnectorSnippetQuery } from '../../src/client-sdk-setup/data/connector-snippet-query';
import { instanceDataKeys } from '../../src/instance-data/keys';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

describe('useConnectorSnippetQuery', () => {
  it('fills the template with the client URL of the instance shown, loading it only once', async () => {
    const rendered = renderHookWithInstanceData(() => useConnectorSnippetQuery('generic-typescript'), {
      instanceData: createInMemoryInstanceData({ connectionUrls: { client: 'https://first.example.com' } })
    });
    await waitFor(() => expect(rendered.result.current.data).toContain('https://first.example.com'));

    rendered.setInstanceData(
      createInMemoryInstanceData({
        instanceId: 'instance_2',
        connectionUrls: { client: 'https://second.example.com' }
      })
    );

    expect(rendered.result.current.data).toContain('https://second.example.com');
    expect(rendered.result.current.data).not.toContain('https://first.example.com');
    expect(
      rendered.queryClient
        .getQueryCache()
        .findAll({ queryKey: instanceDataKeys.connectorSnippet('generic-typescript') })
    ).toHaveLength(1);
  });

  it('shows nothing from the previous template while the next one loads', async () => {
    let snippetId: ConnectorSnippetId = 'generic-typescript';
    const rendered = renderHookWithInstanceData(() => useConnectorSnippetQuery(snippetId), {
      instanceData: createInMemoryInstanceData()
    });
    await waitFor(() => expect(rendered.result.current.data).toBeDefined());

    snippetId = 'generic-dart';
    rendered.rerender();

    expect(rendered.result.current.data).toBeUndefined();
    expect(rendered.result.current.isPending).toBe(true);
    await waitFor(() => expect(rendered.result.current.data).toContain('PowerSyncDatabase'));
  });
});
