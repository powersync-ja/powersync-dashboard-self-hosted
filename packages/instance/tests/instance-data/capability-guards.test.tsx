import { describe, expect, it } from 'vitest';
import type { InstanceCapabilities } from '../../src/instance-data/InstanceData';
import { useInstanceData } from '../../src/instance-data/InstanceDataProvider';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderHookWithInstanceData } from '../lib/render';

const renderGuarded = (capabilities: Partial<InstanceCapabilities>) => {
  const instanceData = createInMemoryInstanceData({ capabilities });
  const { result } = renderHookWithInstanceData(() => useInstanceData(), { instanceData });
  return { adapter: instanceData, guarded: result.current };
};

const NOT_AVAILABLE: Array<[string, { status: 'unavailable' | 'unknown'; reason: string }]> = [
  ['unavailable', { status: 'unavailable', reason: 'Sync Config is managed in the Service configuration.' }],
  ['unknown', { status: 'unknown', reason: 'The Service didn’t say how its Sync Config is managed.' }]
];

describe('capability guards', () => {
  it.each(NOT_AVAILABLE)(
    'refuses to deploy while deploying is %s, without asking the instance',
    async (_case, capability) => {
      const { adapter, guarded } = renderGuarded({ deploySyncConfig: capability });

      await expect(guarded.deploySyncConfig('streams: {}')).rejects.toThrow(capability.reason);
      expect(adapter.deployedContents).toEqual([]);
    }
  );

  it.each(NOT_AVAILABLE)(
    'refuses to reprocess while reprocess is %s, without asking the instance',
    async (_case, capability) => {
      const { adapter, guarded } = renderGuarded({ reprocess: capability });

      await expect(guarded.reprocess()).rejects.toThrow(capability.reason);
      expect(adapter.reprocessCount).toBe(0);
    }
  );

  it.each(NOT_AVAILABLE)(
    'refuses to validate while validation is %s, without asking the instance',
    async (_case, capability) => {
      const { adapter, guarded } = renderGuarded({ validateSyncConfig: capability });

      await expect(guarded.validateSyncConfig('streams: {}')).rejects.toThrow(capability.reason);
      expect(adapter.validatedContents).toEqual([]);
    }
  );

  it('says why when the capability gives no reason', async () => {
    const { guarded } = renderGuarded({ reprocess: { status: 'unknown' } });

    await expect(guarded.reprocess()).rejects.toThrow('Reprocess isn’t available for this instance right now.');
  });

  it('passes available actions through to the instance', async () => {
    const { adapter, guarded } = renderGuarded({});

    await guarded.validateSyncConfig('streams: a');
    await guarded.deploySyncConfig('streams: b');
    await guarded.reprocess();

    expect(adapter.validatedContents).toEqual(['streams: a']);
    expect(adapter.deployedContents).toEqual(['streams: b']);
    expect(adapter.reprocessCount).toBe(1);
  });
});
