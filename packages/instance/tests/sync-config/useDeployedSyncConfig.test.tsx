import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDeployedSyncConfig } from '../../src/sync-config/data/useDeployedSyncConfig';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

describe('useDeployedSyncConfig', () => {
  it('reads the active Sync Config with what its YAML parses to', async () => {
    const definition = 'streams:\n  lists:\n    query: SELECT * FROM lists\n';
    const instanceData = createInMemoryInstanceData({ syncConfig: { active: { content: definition } } });

    const { result } = renderHookWithInstanceData(() => useDeployedSyncConfig(), { instanceData });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        definition,
        parsed: { streams: { lists: { query: 'SELECT * FROM lists' } } }
      })
    );
  });
});
