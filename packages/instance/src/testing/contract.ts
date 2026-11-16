/**
 * @fileoverview Contract cases every `InstanceData` adapter must pass
 * @module testing/contract
 *
 * Each adapter's test suite calls `describeInstanceDataContract` with a subject that builds the
 * adapter over its real client, with only the remote boundary (msw, a stub client) arranged.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  type InstanceData,
  InstanceRequestTimeoutError,
  type InstanceSchema,
  InstanceUnreachableError,
  type ServiceDiagnostics,
  type SyncConfigValidationIssue
} from '../instance-data/InstanceData';
import { buildDiagnosticsError, buildServiceDiagnostics, buildSyncConfigDiagnostics } from './diagnostics-fixtures';

/** An adapter whose deployed sync config and Sync Config Draft the test can change from outside it. */
export interface InstanceDataWithOutsideChanges {
  instanceData: InstanceData;
  /** Deploys `content` the way another deployment would, without going through the adapter. */
  changeSyncConfigElsewhere(content: string): void | Promise<void>;
  /** Saves `content` as the Sync Config Draft the way another tab would. */
  changeDraftElsewhere(content: string): void | Promise<void>;
}

export interface InstanceDataContractSubject {
  /** Builds the adapter with its remote boundary answering diagnostics with `diagnostics`. */
  withDiagnostics(diagnostics: ServiceDiagnostics): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with its remote boundary failing diagnostics requests outright. */
  withFailingDiagnostics(): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with the instance not answering, e.g. a 503 from a proxy in front of it. */
  withUnreachableInstance(): InstanceData | Promise<InstanceData>;
  /**
   * Builds the adapter with `content` deployed and serving clients, or nothing deployed when
   * `null`, and no Sync Config Draft.
   */
  withSyncConfig(content: string | null): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with its remote boundary reporting `schema` as the source database's. */
  withSchema(schema: InstanceSchema): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with its remote boundary finding `issues` in any content it validates. */
  withValidationIssues(issues: SyncConfigValidationIssue[]): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with its remote boundary failing validation requests outright. */
  withFailingValidation(): InstanceData | Promise<InstanceData>;
  /** Builds the adapter with its remote boundary not answering validation requests in time. */
  withValidationTimeout(): InstanceData | Promise<InstanceData>;
  /**
   * Builds the adapter with its remote boundary accepting deployments, or rejecting them. An
   * accepted deployment then reads back the way the instance reports it, deploying or active.
   */
  withDeployments(outcome: 'accepted' | 'rejected'): InstanceData | Promise<InstanceData>;
  /**
   * Builds the adapter over a remote boundary the test can change from outside it, for the
   * adapter's subscriptions. Adapters without them are still built; their cases are skipped.
   */
  withOutsideChanges(): InstanceDataWithOutsideChanges | Promise<InstanceDataWithOutsideChanges>;
  /**
   * Builds the adapter with its remote boundary accepting reprocess requests, or rejecting them,
   * with `syncConfig` deployed when given.
   */
  withReprocess(outcome: 'accepted' | 'rejected', syncConfig?: string): InstanceData | Promise<InstanceData>;
}

export function describeInstanceDataContract(adapterName: string, subject: InstanceDataContractSubject) {
  describe(`${adapterName} InstanceData contract`, () => {
    it('identifies the instance', async () => {
      const instanceData = await subject.withDiagnostics(buildServiceDiagnostics());

      expect(instanceData.instanceId).toEqual(expect.any(String));
      expect(instanceData.instanceId).not.toBe('');
    });

    it('reports the client URL as an absolute URL, or empty when the app doesn’t know it', async () => {
      const { connectionUrls } = await subject.withDiagnostics(buildServiceDiagnostics());

      if (connectionUrls.client !== '') {
        expect(() => new URL(connectionUrls.client)).not.toThrow();
      }
    });

    it('returns the Service diagnostics snapshot unchanged', async () => {
      const diagnostics = buildServiceDiagnostics({
        active: buildSyncConfigDiagnostics({ versionLabel: '3' }),
        deploying: buildSyncConfigDiagnostics({ errors: [buildDiagnosticsError({ level: 'fatal' })] }),
        connectionErrors: [buildDiagnosticsError()]
      });
      const instanceData = await subject.withDiagnostics(diagnostics);

      await expect(instanceData.getDiagnostics()).resolves.toEqual(diagnostics);
    });

    it('rejects with an error when diagnostics cannot be read', async () => {
      const instanceData = await subject.withFailingDiagnostics();

      const rejection = instanceData.getDiagnostics();
      await expect(rejection).rejects.toBeInstanceOf(Error);
      await expect(rejection).rejects.not.toBeInstanceOf(InstanceUnreachableError);
    });

    it('rejects with InstanceUnreachableError and a message when the instance does not answer', async () => {
      const instanceData = await subject.withUnreachableInstance();

      const rejection = instanceData.getDiagnostics();
      await expect(rejection).rejects.toBeInstanceOf(InstanceUnreachableError);
      await expect(rejection).rejects.toMatchObject({ message: expect.stringMatching(/\S/) });
    });

    it('reads no sync config before the first deployment', async () => {
      const instanceData = await subject.withSyncConfig(null);

      const syncConfig = await instanceData.getSyncConfig();

      expect(syncConfig.active).toBeUndefined();
      expect(syncConfig.deploying).toBeUndefined();
    });

    it('reads the deployed sync config as it was deployed', async () => {
      const instanceData = await subject.withSyncConfig(DEPLOYED_SYNC_CONFIG);

      const syncConfig = await instanceData.getSyncConfig();

      expect((syncConfig.deploying ?? syncConfig.active)?.content).toBe(DEPLOYED_SYNC_CONFIG);
    });

    it('has no Sync Config Draft until one is saved', async () => {
      const instanceData = await subject.withSyncConfig(DEPLOYED_SYNC_CONFIG);

      await expect(instanceData.syncConfigDrafts.get()).resolves.toBeNull();
    });

    it('returns the latest saved Sync Config Draft', async () => {
      const { syncConfigDrafts } = await subject.withSyncConfig(DEPLOYED_SYNC_CONFIG);

      await syncConfigDrafts.save('streams: first');
      await expect(syncConfigDrafts.get()).resolves.toMatchObject({ content: 'streams: first' });

      await syncConfigDrafts.save('');
      await expect(syncConfigDrafts.get(), 'an emptied draft is still a draft').resolves.toMatchObject({
        content: ''
      });
    });

    it('discards the Sync Config Draft, and discarding none is not an error', async () => {
      const { syncConfigDrafts } = await subject.withSyncConfig(DEPLOYED_SYNC_CONFIG);
      await syncConfigDrafts.save('streams: unwanted');

      await syncConfigDrafts.discard();
      await expect(syncConfigDrafts.get()).resolves.toBeNull();

      await expect(syncConfigDrafts.discard()).resolves.toBeUndefined();
    });

    it('reads the source database schema', async () => {
      const instanceData = await subject.withSchema(SOURCE_SCHEMA);

      const schema = await instanceData.getSchema();

      expect(schema.connections.flatMap((connection) => connection.schemas)).toEqual(
        SOURCE_SCHEMA.connections[0]!.schemas.map((schema) =>
          expect.objectContaining({
            name: schema.name,
            tables: schema.tables.map((table) => expect.objectContaining({ name: table.name }))
          })
        )
      );
    });

    it('reports no issues in valid sync config', async () => {
      const instanceData = await subject.withValidationIssues([]);

      await expect(instanceData.validateSyncConfig(DEPLOYED_SYNC_CONFIG)).resolves.toMatchObject({ errors: [] });
    });

    it('reports the issues found in sync config, with their location', async () => {
      const issue: SyncConfigValidationIssue = {
        level: 'fatal',
        message: 'Table todos not found',
        location: { start_offset: 47, end_offset: 52 }
      };
      const instanceData = await subject.withValidationIssues([issue]);

      const validation = await instanceData.validateSyncConfig(DEPLOYED_SYNC_CONFIG);

      expect(validation.errors).toEqual([expect.objectContaining(issue)]);
    });

    it('rejects with a message when validation cannot run, rather than reporting issues', async () => {
      const instanceData = await subject.withFailingValidation();

      await expect(instanceData.validateSyncConfig(DEPLOYED_SYNC_CONFIG)).rejects.toMatchObject({
        message: expect.stringMatching(/\S/)
      });
    });

    it('rejects with InstanceRequestTimeoutError when validation doesn’t answer in time', async () => {
      const instanceData = await subject.withValidationTimeout();

      const rejection = instanceData.validateSyncConfig(DEPLOYED_SYNC_CONFIG);
      await expect(rejection).rejects.toBeInstanceOf(InstanceRequestTimeoutError);
      await expect(rejection).rejects.toMatchObject({ message: expect.stringMatching(/\S/) });
    });

    it('resolves once a deployment is accepted', async () => {
      const instanceData = await subject.withDeployments('accepted');

      await expect(instanceData.deploySyncConfig(DEPLOYED_SYNC_CONFIG)).resolves.toBeUndefined();
    });

    it('reads an accepted deployment back as deploying or active', async () => {
      const instanceData = await subject.withDeployments('accepted');

      await instanceData.deploySyncConfig(NEXT_SYNC_CONFIG);
      const syncConfig = await instanceData.getSyncConfig();

      // Whether it is still processing is the instance's to say.
      expect([syncConfig.deploying?.content, syncConfig.active?.content]).toContain(NEXT_SYNC_CONFIG);
    });

    it('tells sync config subscribers about a deployment made elsewhere, until they unsubscribe', async (context) => {
      const { instanceData, changeSyncConfigElsewhere } = await subject.withOutsideChanges();
      const { subscribeToSyncConfig } = instanceData;
      if (!subscribeToSyncConfig) {
        context.skip('The adapter doesn’t announce sync config changes');
        return;
      }

      await expectNotifiedUntilUnsubscribed(subscribeToSyncConfig, changeSyncConfigElsewhere);
    });

    it('tells Sync Config Draft subscribers about a draft saved elsewhere, until they unsubscribe', async (context) => {
      const { instanceData, changeDraftElsewhere } = await subject.withOutsideChanges();
      const { subscribe } = instanceData.syncConfigDrafts;
      if (!subscribe) {
        context.skip('The adapter doesn’t announce draft changes');
        return;
      }

      await expectNotifiedUntilUnsubscribed(subscribe, changeDraftElsewhere);
    });

    it('rejects with a message when a deployment is not accepted', async () => {
      const instanceData = await subject.withDeployments('rejected');

      const rejection = instanceData.deploySyncConfig(DEPLOYED_SYNC_CONFIG);
      await expect(rejection).rejects.toBeInstanceOf(Error);
      await expect(rejection).rejects.toMatchObject({ message: expect.stringMatching(/\S/) });
    });

    it('resolves once a reprocess is accepted', async () => {
      const instanceData = await subject.withReprocess('accepted');

      await expect(instanceData.reprocess()).resolves.toBeUndefined();
    });

    it('reads the deployed sync config back after a reprocess, deploying again or unchanged', async () => {
      const instanceData = await subject.withReprocess('accepted', DEPLOYED_SYNC_CONFIG);

      await instanceData.reprocess();
      const { active, deploying } = await instanceData.getSyncConfig();

      // The Service deploys the same config again; Cloud reports no change.
      expect((deploying ?? active)?.content).toBe(DEPLOYED_SYNC_CONFIG);
      expect([undefined, DEPLOYED_SYNC_CONFIG]).toContain(deploying?.content);
    });

    it('rejects with a message when a reprocess is not accepted', async () => {
      const instanceData = await subject.withReprocess('rejected');

      const rejection = instanceData.reprocess();
      await expect(rejection).rejects.toBeInstanceOf(Error);
      await expect(rejection).rejects.toMatchObject({ message: expect.stringMatching(/\S/) });
    });
  });
}

const DEPLOYED_SYNC_CONFIG = 'streams:\n  todos:\n    query: SELECT * FROM todos\n';
const NEXT_SYNC_CONFIG = 'streams:\n  lists:\n    query: SELECT * FROM lists\n';

/** Long enough for an adapter's watch to report a change, real timers assumed. */
const letChangesArrive = () => new Promise((resolve) => setTimeout(resolve, 20));

/**
 * A subscriber hears about an outside change, and stops hearing once it unsubscribes. Being told
 * once on subscribing is allowed, so calls before the change don't count.
 */
const expectNotifiedUntilUnsubscribed = async (
  subscribe: (onChange: () => void) => () => void,
  changeElsewhere: (content: string) => void | Promise<void>
) => {
  const onChange = vi.fn();
  const unsubscribe = subscribe(onChange);
  await letChangesArrive();
  onChange.mockClear();

  await changeElsewhere('streams:\n  first:\n    query: SELECT * FROM first\n');
  await vi.waitFor(() => expect(onChange).toHaveBeenCalled());

  unsubscribe();
  await letChangesArrive();
  onChange.mockClear();
  await changeElsewhere('streams:\n  second:\n    query: SELECT * FROM second\n');
  await letChangesArrive();

  expect(onChange, 'no calls once unsubscribed').not.toHaveBeenCalled();
};

const SOURCE_SCHEMA: InstanceSchema = {
  connections: [
    {
      tag: 'default',
      schemas: [{ name: 'public', tables: [{ name: 'todos', columns: [{ name: 'id', type: 'uuid' }] }] }]
    }
  ],
  defaultSchema: 'public'
};
