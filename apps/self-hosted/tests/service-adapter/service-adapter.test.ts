import {
  guardInstanceData,
  InstanceUnreachableError,
  type InstanceData,
  type ServiceDiagnostics,
  type SyncRulesMigrator
} from '@powersync-dashboard/instance';
import { buildSyncConfigDiagnostics } from '@powersync-dashboard/instance/testing';
import { describeInstanceDataContract } from '@powersync-dashboard/instance/testing/contract';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createBrowserDraftStore, draftStorageKey } from '~/service/browser-draft-store';
import { createServiceClient } from '~/service/service-client';
import { findServiceRequestError } from '~/service/service-errors';
import { createServiceInstance, SELF_HOSTED_INSTANCE_ID } from '~/service/service-instance-data';
import type { ServiceStatus } from '~/service/service-status';
import { MemoryStorage } from '../lib/memory-storage';
import {
  DASHBOARD_ORIGIN,
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDeploy,
  onDiagnostics,
  onReprocess,
  onSchema,
  onValidate,
  proxyServiceUnreachable,
  server,
  serviceData,
  serviceError
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const API_MANAGED: ServiceStatus = { version: '1.28.0', syncConfigManagement: 'api' };

const NO_MIGRATOR: SyncRulesMigrator = { syncRulesToSyncStreams: (source) => ({ type: 'success', result: source }) };

interface BuildOptions {
  /** `null` before diagnostics are read */
  status?: ServiceStatus | null;
  storage?: Storage;
  /** Where another tab's draft changes are announced; none by default */
  events?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  clientUrl?: string;
}

const buildInstanceData = ({
  status = API_MANAGED,
  storage = new MemoryStorage(),
  events,
  clientUrl = 'https://sync.example.com'
}: BuildOptions = {}): InstanceData =>
  createServiceInstance({
    client: createServiceClient({ baseUrl: DASHBOARD_ORIGIN }),
    drafts: createBrowserDraftStore({ instanceId: SELF_HOSTED_INSTANCE_ID, storage, events }),
    clientUrl,
    loadSyncRulesMigrator: async () => NO_MIGRATOR
  }).snapshot({ status: status ?? undefined });

const arrange = (...handlers: Parameters<typeof server.use>) => {
  server.use(...handlers);
  return buildInstanceData();
};

describeInstanceDataContract('Self-hosted Service', {
  withDiagnostics: (diagnostics) => arrange(onDiagnostics(() => serviceData(diagnostics))),
  withFailingDiagnostics: () =>
    arrange(onDiagnostics(() => serviceError(500, 'PSYNC_S2001', 'Internal error while reading diagnostics'))),
  withUnreachableInstance: () => arrange(onDiagnostics(() => new HttpResponse('<html>503</html>', { status: 503 }))),
  withSyncConfig: (content) =>
    arrange(
      onCurrentSyncConfig(() =>
        content === null ? noActiveSyncConfig() : serviceData({ current: { slot_name: 'slot_1', content }, next: null })
      ),
      onDiagnostics(() => serviceData({ connections: [] }))
    ),
  withSchema: (schema) => arrange(onSchema(() => serviceData(schema))),
  withValidationIssues: (issues) => arrange(onValidate(() => serviceData({ connections: [], errors: issues }))),
  withFailingValidation: () => arrange(onValidate(() => serviceError(500, 'PSYNC_S2001', 'Validation failed to run'))),
  withValidationTimeout: () =>
    arrange(
      onValidate(() =>
        serviceError(504, 'DASHBOARD_PROXY_SERVICE_TIMEOUT', 'The PowerSync Service did not respond in time.')
      )
    ),
  withDeployments: (outcome) => {
    if (outcome === 'rejected') {
      return arrange(
        onDeploy(() => serviceError(422, 'PSYNC_R0001', 'Sync config parsing failed', 'Unexpected token'))
      );
    }
    // The Service reports an accepted sync config as `next` until it replaces the active one.
    let deployedContent: string | null = null;
    return arrange(
      onDeploy(async ({ request }) => {
        deployedContent = ((await request.json()) as { content: string }).content;
        return serviceData({ slot_name: 'slot_2' });
      }),
      onCurrentSyncConfig(() =>
        serviceData({
          current: { slot_name: 'slot_1', content: 'streams: {}' },
          next: deployedContent === null ? null : { slot_name: 'slot_2', content: deployedContent }
        })
      )
    );
  },
  withOutsideChanges: () => {
    const storage = new MemoryStorage();
    return {
      instanceData: buildInstanceData({ storage, events: window }),
      // The Service announces no deployments, so there is nothing to subscribe to.
      changeSyncConfigElsewhere: () => undefined,
      // Another tab writes the same storage, and the browser announces it here.
      changeDraftElsewhere: (content) => {
        const key = draftStorageKey(SELF_HOSTED_INSTANCE_ID);
        storage.setItem(key, JSON.stringify({ content, savedAt: new Date().toISOString() }));
        window.dispatchEvent(new StorageEvent('storage', { key }));
      }
    };
  },
  withReprocess: (outcome, syncConfig) => {
    // The Service reports the reprocessed config as `next` until it replaces the active one.
    let isReprocessed = false;
    return arrange(
      onReprocess(() => {
        if (outcome === 'rejected') {
          return serviceError(409, 'PSYNC_S4106', 'Busy processing sync config - cannot reprocess');
        }
        isReprocessed = true;
        return serviceData({ connections: [{ tag: 'default', slot_name: 'slot_3' }] });
      }),
      onCurrentSyncConfig(() =>
        syncConfig === undefined
          ? noActiveSyncConfig()
          : serviceData({
              current: { slot_name: 'slot_1', content: syncConfig },
              next: isReprocessed ? { slot_name: 'slot_3', content: syncConfig } : null
            })
      ),
      onDiagnostics(() => serviceData({ connections: [] }))
    );
  }
});

describe('Self-hosted Service adapter', () => {
  it('identifies the one instance with a constant and offers no Dashboard telemetry', () => {
    const instanceData = buildInstanceData();

    expect(instanceData.instanceId).toBe(SELF_HOSTED_INSTANCE_ID);
    expect(instanceData.track).toBeUndefined();
  });

  it('reports the configured public client URL, and an empty one when it isn’t configured', () => {
    expect(buildInstanceData().connectionUrls.client).toBe('https://sync.example.com');
    expect(buildInstanceData({ clientUrl: '' }).connectionUrls.client).toBe('');
  });

  it('offers the Supabase authenticator switched off, since the Service doesn’t report client auth', () => {
    expect(buildInstanceData().supabaseAuth).toBeUndefined();
  });

  describe('diagnostics', () => {
    it('asks the Service for diagnostics through the same-origin proxy', async () => {
      const requests: Request[] = [];
      const instanceData = arrange(
        onDiagnostics(({ request }) => {
          requests.push(request);
          return serviceData({ connections: [] });
        })
      );

      await instanceData.getDiagnostics();

      expect(requests).toHaveLength(1);
      expect(new URL(requests[0]!.url).origin).toBe(DASHBOARD_ORIGIN);
      expect(requests[0]!.headers.get('authorization'), 'the token is the proxy’s to add').toBeNull();
    });

    it('treats the proxy failing to reach the Service as unreachable, with its reason', async () => {
      const instanceData = arrange(onDiagnostics(() => proxyServiceUnreachable()));

      const error = await instanceData.getDiagnostics().catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(InstanceUnreachableError);
      expect(findServiceRequestError(error)?.kind).toBe('service-unreachable');
    });

    it('treats a network failure as unreachable', async () => {
      const instanceData = arrange(onDiagnostics(() => HttpResponse.error()));

      const error = await instanceData.getDiagnostics().catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(InstanceUnreachableError);
      expect(findServiceRequestError(error)?.kind).toBe('dashboard-unreachable');
    });

    it('reports a rejected token as an error, not as unreachable', async () => {
      const instanceData = arrange(onDiagnostics(() => serviceError(401, 'PSYNC_S2101', 'Authentication required')));

      const error = await instanceData.getDiagnostics().catch((caught: unknown) => caught);

      expect(error).not.toBeInstanceOf(InstanceUnreachableError);
      expect(error).toMatchObject({ message: 'The PowerSync Service rejected the dashboard’s token.' });
      expect(findServiceRequestError(error)?.kind).toBe('token-rejected');
    });

    it('doesn’t blame the token for a gateway’s 401, which carries no Service error', async () => {
      const instanceData = arrange(
        onDiagnostics(() => new HttpResponse('<html>Sign in required</html>', { status: 401 }))
      );

      const error = await instanceData.getDiagnostics().catch((caught: unknown) => caught);

      expect(findServiceRequestError(error)?.kind).toBe('request-rejected');
      expect(error).toMatchObject({ message: expect.stringContaining('HTTP 401') });
    });

    it.each([
      ['a body without data', HttpResponse.json({ connections: [] })],
      ['data missing the connections', HttpResponse.json({ data: { active_sync_rules: {} } })],
      ['a malformed connection', HttpResponse.json({ data: { connections: [{ id: 1 }] } })],
      ['an HTML page', new HttpResponse('<html>Sign in</html>', { headers: { 'Content-Type': 'text/html' } })]
    ])('rejects %s as a response it cannot read', async (_case, response) => {
      const instanceData = arrange(onDiagnostics(() => response));

      const error = await instanceData.getDiagnostics().catch((caught: unknown) => caught);

      expect(error).not.toBeInstanceOf(InstanceUnreachableError);
      expect(findServiceRequestError(error)?.kind).toBe('unexpected-response');
    });

    it('reads the replication lag the Service reports for the active sync config, in bytes', async () => {
      const diagnostics = {
        connections: [],
        active_sync_rules: buildSyncConfigDiagnostics({ replicationLagBytes: 5_120 })
      };
      const instanceData = arrange(onDiagnostics(() => serviceData(diagnostics)));

      const { active_sync_rules } = await instanceData.getDiagnostics();

      expect(active_sync_rules?.connections[0]?.replication_lag_bytes).toBe(5_120);
    });

    it('reads diagnostics without a replication lag, which the Service omits when it can’t measure it', async () => {
      const diagnostics = { connections: [], active_sync_rules: buildSyncConfigDiagnostics() };
      const instanceData = arrange(onDiagnostics(() => serviceData(diagnostics)));

      const { active_sync_rules } = await instanceData.getDiagnostics();

      expect(active_sync_rules?.connections[0]?.replication_lag_bytes).toBeUndefined();
    });

    it('keeps fields a newer Service adds', async () => {
      const diagnostics = { connections: [], service: { version: '1.40.0' }, something_new: true };
      const instanceData = arrange(onDiagnostics(() => serviceData(diagnostics)));

      await expect(instanceData.getDiagnostics()).resolves.toMatchObject(diagnostics);
    });
  });

  describe('deployed sync config', () => {
    it('reads the active and the deploying config', async () => {
      const instanceData = arrange(
        onCurrentSyncConfig(() =>
          serviceData({
            current: { slot_name: 'a', content: 'streams: {}' },
            next: { slot_name: 'b', content: 'next' }
          })
        )
      );

      await expect(instanceData.getSyncConfig()).resolves.toEqual({
        active: { content: 'streams: {}' },
        deploying: { content: 'next' }
      });
    });

    it('reads a first deployment still processing from diagnostics, since nothing is active yet', async () => {
      const diagnosticsRequests: unknown[] = [];
      const instanceData = arrange(
        onCurrentSyncConfig(() => noActiveSyncConfig()),
        onDiagnostics(async ({ request }) => {
          diagnosticsRequests.push(await request.json());
          return serviceData({
            connections: [],
            deploying_sync_rules: { ...buildSyncConfigDiagnostics(), content: 'streams: first' }
          } satisfies ServiceDiagnostics);
        })
      );

      await expect(instanceData.getSyncConfig()).resolves.toEqual({ deploying: { content: 'streams: first' } });
      expect(diagnosticsRequests).toEqual([{ sync_rules_content: true }]);
    });

    it('rejects when the Service fails to read it', async () => {
      const instanceData = arrange(onCurrentSyncConfig(() => serviceError(500, 'PSYNC_S2001', 'Storage unavailable')));

      await expect(instanceData.getSyncConfig()).rejects.toMatchObject({ message: 'Storage unavailable' });
    });

    it('rejects a response without the active config’s content', async () => {
      const instanceData = arrange(onCurrentSyncConfig(() => serviceData({ current: { slot_name: 'a' } })));

      await expect(instanceData.getSyncConfig()).rejects.toThrow('couldn’t read');
    });
  });

  describe('schema', () => {
    it('reads the source database schema with each column’s types', async () => {
      const instanceData = arrange(
        onSchema(() =>
          serviceData({
            connections: [
              {
                tag: 'default',
                schemas: [
                  {
                    name: 'public',
                    tables: [
                      {
                        name: 'todos',
                        columns: [
                          { name: 'id', type: 'uuid', internal_type: 'uuid', pg_type: 'uuid', sqlite_type: 'text' },
                          { name: 'done', type: 'boolean', internal_type: 'boolean', sqlite_type: 4 }
                        ]
                      }
                    ]
                  }
                ]
              }
            ],
            defaultConnectionTag: 'default',
            defaultSchema: 'public'
          })
        )
      );

      const schema = await instanceData.getSchema();

      expect(schema.connections[0]!.schemas[0]!.tables[0]!.columns).toEqual([
        expect.objectContaining({ name: 'id', type: 'uuid', sqlite_type: 'text' }),
        expect.objectContaining({ name: 'done', type: 'boolean', sqlite_type: 4 })
      ]);
      expect(schema.defaultSchema).toBe('public');
    });

    it('rejects a schema it cannot read', async () => {
      const instanceData = arrange(onSchema(() => serviceData({ connections: 'none' })));

      await expect(instanceData.getSchema()).rejects.toThrow('couldn’t read');
    });
  });

  describe('validation', () => {
    it('sends the content and reports the issues found with their location', async () => {
      const bodies: unknown[] = [];
      const instanceData = arrange(
        onValidate(async ({ request }) => {
          bodies.push(await request.json());
          return serviceData({
            connections: [],
            errors: [
              {
                level: 'fatal',
                message: 'Table todos not found',
                location: { start_offset: 4, end_offset: 9 },
                ts: 'x'
              }
            ]
          });
        })
      );

      const validation = await instanceData.validateSyncConfig('streams: {}');

      expect(bodies).toEqual([{ sync_rules: 'streams: {}' }]);
      expect(validation.errors).toEqual([
        { level: 'fatal', message: 'Table todos not found', location: { start_offset: 4, end_offset: 9 } }
      ]);
    });

    it('rejects a response it cannot read, rather than reporting no issues', async () => {
      const instanceData = arrange(onValidate(() => serviceData({ valid: true })));

      await expect(instanceData.validateSyncConfig('streams: {}')).rejects.toThrow('couldn’t read');
    });
  });

  describe('deployment', () => {
    it('deploys the content through the same-origin proxy', async () => {
      const bodies: unknown[] = [];
      const instanceData = arrange(
        onDeploy(async ({ request }) => {
          bodies.push(await request.json());
          return serviceData({ slot_name: 'slot_2' });
        })
      );

      await instanceData.deploySyncConfig('streams: {}');

      expect(bodies).toEqual([{ content: 'streams: {}' }]);
    });

    it('rejects with the Service’s reason when it refuses the deployment', async () => {
      const instanceData = arrange(
        onDeploy(() =>
          serviceError(
            422,
            'PSYNC_S4105',
            'Sync config API disabled',
            'Update sync config in the service configuration'
          )
        )
      );

      await expect(instanceData.deploySyncConfig('streams: {}')).rejects.toThrow(
        'Sync config API disabled: Update sync config in the service configuration'
      );
    });

    it('rejects with the proxy’s reason when it refuses a cross-origin mutation', async () => {
      const instanceData = arrange(
        onDeploy(() =>
          serviceError(
            403,
            'DASHBOARD_PROXY_CROSS_ORIGIN_REJECTED',
            'This action must be sent from the dashboard itself.'
          )
        )
      );

      await expect(instanceData.deploySyncConfig('streams: {}')).rejects.toThrow(
        'This action must be sent from the dashboard itself.'
      );
    });

    it.each([
      ['Config-managed', { ...API_MANAGED, syncConfigManagement: 'config' as const }],
      ['of unknown management', { ...API_MANAGED, syncConfigManagement: 'unknown' as const }]
    ])('refuses to deploy Sync Config %s without asking the Service', async (_case, status) => {
      const deploy = vi.fn(() => serviceData({ slot_name: 'slot_2' }));
      server.use(onDeploy(deploy));
      // As features receive it: the provider guards every action by its capability.
      const instanceData = guardInstanceData(buildInstanceData({ status }));

      await expect(instanceData.deploySyncConfig('streams: {}')).rejects.toThrow(/\S/);
      expect(deploy).not.toHaveBeenCalled();
    });
  });

  describe('reprocess', () => {
    it('rejects with the Service’s reason when a sync config is still deploying', async () => {
      const instanceData = arrange(
        onReprocess(() => serviceError(409, 'PSYNC_S4106', 'Busy processing sync config - cannot reprocess'))
      );

      await expect(instanceData.reprocess()).rejects.toThrow('Busy processing sync config - cannot reprocess');
    });

    it('refuses to reprocess without a known Service status, without asking the Service', async () => {
      const reprocess = vi.fn(() => serviceData({ connections: [] }));
      server.use(onReprocess(reprocess));
      const instanceData = guardInstanceData(buildInstanceData({ status: null }));

      await expect(instanceData.reprocess()).rejects.toThrow(/\S/);
      expect(reprocess).not.toHaveBeenCalled();
    });

    it('reprocesses on a Service that reports no version, as when the version check is skipped', async () => {
      const reprocess = vi.fn(() => serviceData({ connections: [] }));
      server.use(onReprocess(reprocess));
      const instanceData = buildInstanceData({ status: { syncConfigManagement: 'api' } });

      await instanceData.reprocess();

      expect(reprocess).toHaveBeenCalledOnce();
    });
  });

  describe('Sync Config Drafts', () => {
    it('keeps the draft in browser storage, so it survives a reload', async () => {
      const storage = new MemoryStorage();
      await buildInstanceData({ storage }).syncConfigDrafts.save('streams: draft');

      const afterReload = buildInstanceData({ storage });

      await expect(afterReload.syncConfigDrafts.get()).resolves.toMatchObject({
        content: 'streams: draft',
        savedAt: expect.any(Date)
      });
    });

    it('reads a corrupt stored draft as no draft', async () => {
      const storage = new MemoryStorage();
      storage.setItem('powersync-dashboard:sync-config-draft:self-hosted', '{not json');

      await expect(buildInstanceData({ storage }).syncConfigDrafts.get()).resolves.toBeNull();
    });

    it('reports a draft changed in another tab', () => {
      const events = new EventTarget();
      const drafts = createBrowserDraftStore({
        instanceId: SELF_HOSTED_INSTANCE_ID,
        storage: new MemoryStorage(),
        events
      });
      const onChange = vi.fn();
      const unsubscribe = drafts.subscribe!(onChange);

      events.dispatchEvent(new StorageEvent('storage', { key: 'powersync-dashboard:sync-config-draft:self-hosted' }));
      events.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
      unsubscribe();
      events.dispatchEvent(new StorageEvent('storage', { key: 'powersync-dashboard:sync-config-draft:self-hosted' }));

      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('rejects a save the browser can’t store, so the editor keeps the draft open', async () => {
      const storage = new MemoryStorage();
      storage.setItem = () => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      };

      await expect(buildInstanceData({ storage }).syncConfigDrafts.save('streams: big')).rejects.toThrow(
        'storage may be full'
      );
    });
  });

  it('never sends a request the proxy doesn’t allow', async () => {
    const unexpected = vi.fn(() => HttpResponse.json({}));
    server.use(http.all(`${DASHBOARD_ORIGIN}/*`, unexpected));
    server.use(
      onDiagnostics(() => serviceData({ connections: [] })),
      onSchema(() => serviceData({ connections: [] })),
      onValidate(() => serviceData({ errors: [] })),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onDeploy(() => serviceData({})),
      onReprocess(() => serviceData({}))
    );
    const instanceData = buildInstanceData();

    await instanceData.getDiagnostics();
    await instanceData.getSchema();
    await instanceData.validateSyncConfig('x');
    await instanceData.getSyncConfig();
    await instanceData.deploySyncConfig('x');
    await instanceData.reprocess();

    expect(unexpected).not.toHaveBeenCalled();
  });
});
