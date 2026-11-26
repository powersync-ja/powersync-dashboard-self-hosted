import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectCheckpointMode } from '../../src/sync-test/checkpointMode';

const credentials = { endpoint: 'https://instance.powersync.test', token: 'jwt' };

describe('detectCheckpointMode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('probes the checkpoint-request route as the client and uses request mode when the route exists', async () => {
    const fetchMock = vi.fn(async () => ({ status: 400 }) as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      detectCheckpointMode({ ...credentials, endpoint: 'https://instance.powersync.test/service/' })
    ).resolves.toBe('requests');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://instance.powersync.test/service/sync/checkpoint-request',
      expect.objectContaining({ method: 'POST', headers: expect.objectContaining({ Authorization: 'Token jwt' }) })
    );
  });

  it('uses legacy mode when the service has no such route', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ status: 404 }) as Response)
    );

    await expect(detectCheckpointMode(credentials)).resolves.toBe('legacy');
  });

  it('keeps request mode when the probe cannot reach the service', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );

    await expect(detectCheckpointMode(credentials)).resolves.toBe('requests');
  });
});
