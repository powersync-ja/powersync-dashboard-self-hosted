import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstanceRequestTimeoutError } from '../../src/instance-data/InstanceData';
import { instanceDataKeys } from '../../src/instance-data/keys';
import {
  type SyncConfigDeployOutcome,
  type SyncConfigValidateOutcome,
  type SyncRulesMigrationOutcome,
  useSyncConfigEditor
} from '../../src/sync-config/editor/useSyncConfigEditor';
import { SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS } from '../../src/sync-config/editor/useSyncConfigDraftBuffer';
import { buildServiceDiagnostics } from '../../src/testing/diagnostics-fixtures';
import {
  createInMemoryInstanceData,
  type InMemoryInstanceData,
  type InMemoryInstanceDataOptions
} from '../../src/testing/InMemoryInstanceData';
import { renderHookWithInstanceData } from '../lib/render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const DEPLOYED = 'streams:\n  deployed:\n    query: SELECT * FROM lists\n';
const SYNC_RULES = 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n';
const MIGRATED = 'streams:\n  global:\n    query: SELECT * FROM lists\n';

const deployed = (content = DEPLOYED) => ({ active: { content } });

const settle = async () => {
  for (let round = 0; round < 3; round++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
  }
};

const renderEditor = async (instanceData: InMemoryInstanceData) => {
  // Keyed by instance, as an app that switches instance mounts a new editor.
  const rendered = renderHookWithInstanceData(() => useSyncConfigEditor(), { instanceData, isKeyedByInstance: true });
  await settle();
  return rendered;
};

/** Opens the editor on `content` as an unsaved user edit. */
const typeDraft = (result: { current: ReturnType<typeof useSyncConfigEditor> }, content: string) => {
  act(() => {
    result.current.setMode('edit');
  });
  act(() => {
    result.current.saveDraft(content);
  });
};

// Without notifications, as against the Service, only the editor's own reads show what it changed.
describe.each([{ notifications: true }, { notifications: false }])(
  'useSyncConfigEditor workflows (sync config notifications: $notifications)',
  ({ notifications }) => {
    const createInstance = (options: InMemoryInstanceDataOptions = {}) =>
      createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics(), notifications, ...options });

    beforeEach(() => {
      vi.useFakeTimers();
      toast.success.mockClear();
      toast.error.mockClear();
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    describe('validating', () => {
      it('saves the latest edit, validates it, and resolves to the result', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: newest');

        let outcome: SyncConfigValidateOutcome | undefined;
        await act(async () => {
          outcome = await result.current.validate();
        });

        expect(instanceData.validatedContents).toEqual(['streams: newest']);
        expect(instanceData.storedDraft?.content).toBe('streams: newest');
        expect(result.current.validationResult).toEqual({ content: 'streams: newest', errors: [] });
        expect(outcome).toEqual({ status: 'validated', result: { content: 'streams: newest', errors: [] } });
        expect(instanceData.trackedEvents).toContainEqual({ name: 'sync-config-validate' });
      });

      it('validates content handed over by the editor, which may be newer than the last edit', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: older');

        await act(async () => {
          await result.current.validate('streams: still in the editor');
        });

        expect(instanceData.validatedContents).toEqual(['streams: still in the editor']);
      });

      it('locates the issues the instance found in the content', async () => {
        const content = 'streams:\n  broken:\n    query: SELECT FROM\n';
        const instanceData = createInstance({
          syncConfig: deployed(),
          validate: () => ({
            errors: [
              {
                level: 'fatal',
                message: 'Expected a column',
                location: { start_offset: content.indexOf('FROM'), end_offset: content.indexOf('FROM') + 4 }
              }
            ]
          })
        });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, content);

        await act(async () => {
          await result.current.validate();
        });

        expect(result.current.validationResult?.errors).toEqual([
          expect.objectContaining({ level: 'fatal', message: 'Expected a column', lineNumber: 3, columnNumber: 19 })
        ]);
      });

      it('tells validation that couldn’t run apart from issues in the content', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        instanceData.failNextValidation(new Error('Instance is not provisioned'));
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: newest');

        let outcome: SyncConfigValidateOutcome | undefined;
        await act(async () => {
          outcome = await result.current.validate();
        });

        expect(result.current.validationResult?.errors).toEqual([
          {
            level: 'fatal',
            message:
              'An error occurred during validation. If the problem persists, check your queries or try again later. Error details: Instance is not provisioned'
          }
        ]);
        expect(outcome?.status).toBe('validated');
      });

      it('asks to retry validation that timed out', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        instanceData.failNextValidation(new InstanceRequestTimeoutError());
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: newest');

        await act(async () => {
          await result.current.validate();
        });

        expect(result.current.validationResult?.errors[0]?.message).toMatch(/^Validation timed out\. Please retry\./);
      });

      it.each([
        { status: 'unknown' as const, reason: undefined },
        { status: 'unavailable' as const, reason: 'Instance is deprovisioned' }
      ])('does not validate while validation is $status', async (capability) => {
        const instanceData = createInstance({
          syncConfig: deployed(),
          capabilities: { validateSyncConfig: capability }
        });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: newest');

        let outcome: SyncConfigValidateOutcome | undefined;
        await act(async () => {
          outcome = await result.current.validate();
        });

        expect(instanceData.validatedContents).toEqual([]);
        expect(result.current.validationResult).toBeNull();
        expect(outcome).toEqual({ status: 'skipped' });
      });

      it('keeps a validation that finishes after switching instance with its own instance', async () => {
        const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed() });
        const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
        const releaseValidation = first.holdValidations();
        const { result, setInstanceData } = await renderEditor(first);
        typeDraft(result, 'streams: newest');

        let validation: Promise<SyncConfigValidateOutcome> | undefined;
        act(() => {
          validation = result.current.validate();
        });
        await settle();
        expect(result.current.isValidating).toBe(true);

        act(() => {
          setInstanceData(second);
        });
        await settle();
        expect(result.current.isValidating, 'the other instance isn’t validating').toBe(false);

        let outcome: SyncConfigValidateOutcome | undefined;
        await act(async () => {
          await releaseValidation();
          outcome = await validation;
        });

        expect(outcome?.status, 'the result still reaches whoever asked for it').toBe('validated');
        expect(result.current.validationResult, 'the editor shown now has no validation').toBeNull();
      });

      it('shows the latest validation even when an earlier one finishes after it', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        let finishEarlier: () => void = () => undefined;
        vi.spyOn(instanceData, 'validateSyncConfig')
          .mockImplementationOnce(
            () =>
              new Promise((resolve) => {
                finishEarlier = () => resolve({ errors: [{ level: 'warning', message: 'Earlier' }] });
              })
          )
          .mockResolvedValueOnce({ errors: [{ level: 'warning', message: 'Latest' }] });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: v1');

        let earlier: Promise<SyncConfigValidateOutcome> | undefined;
        act(() => {
          earlier = result.current.validate('streams: v1');
        });
        await settle();
        await act(async () => {
          await result.current.validate('streams: v2');
        });
        await act(async () => {
          finishEarlier();
          await earlier;
        });

        expect(result.current.validationResult?.errors[0]?.message).toBe('Latest');
      });

      it('forgets the previous instance’s validation when switching instance', async () => {
        const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed() });
        const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
        const { result, setInstanceData } = await renderEditor(first);
        typeDraft(result, 'streams: newest');
        await act(async () => {
          await result.current.validate();
        });

        act(() => {
          setInstanceData(second);
        });
        await settle();
        act(() => {
          setInstanceData(first);
        });
        await settle();

        expect(result.current.validationResult).toBeNull();
      });
    });

    describe('deploying', () => {
      it('deploys the latest edit, clears the draft, and returns to the deployed sync config', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');

        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          outcome = await result.current.deploy();
        });
        await settle();

        expect(outcome).toEqual({ status: 'deployed' });
        expect(instanceData.validatedContents).toEqual(['streams: to deploy']);
        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
        expect(instanceData.storedDraft).toBeNull();
        expect(result.current.hasDraft).toBe(false);
        expect(result.current.mode).toBe('view');
        expect(result.current.displayContent).toBe('streams: to deploy');
        expect(result.current.isDeploymentInProgress, 'the instance still processes it').toBe(true);
        expect(instanceData.trackedEvents).toContainEqual({ name: 'sync-config-deploy' });
        expect(toast.error).not.toHaveBeenCalled();
      });

      it('reads the shared sync config and diagnostics again once deployed', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result, queryClient } = await renderEditor(instanceData);
        const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
        typeDraft(result, 'streams: to deploy');

        await act(async () => {
          await result.current.deploy();
        });

        expect(invalidateQueries).toHaveBeenCalledWith({
          queryKey: instanceDataKeys.syncConfig('instance_1'),
          exact: true
        });
        expect(invalidateQueries).toHaveBeenCalledWith({
          queryKey: instanceDataKeys.diagnostics('instance_1'),
          exact: true
        });
      });

      it('labels the deployed sync config as deploying while the editor deploys it', async () => {
        const instanceData = createInstance({ syncConfig: deployed(SYNC_RULES) });
        const releaseDeployment = instanceData.holdDeployments();
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');
        act(() => {
          result.current.setMode('view');
        });

        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = result.current.deploy();
        });
        await settle();

        expect(result.current.isDeploying).toBe(true);
        expect(result.current.versionLabel).toBe('Deploying Sync Rules');
        expect(result.current.selectedSource?.metadata).toMatchObject({ type: 'deployed', status: undefined });

        await act(async () => {
          await releaseDeployment();
          await deployment;
        });
        expect(result.current.isDeploying).toBe(false);
      });

      it('keeps the draft and reports the failure once when the deployment isn’t accepted', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        instanceData.failNextDeployment(new Error('Plan limit reached'));
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: not deployed');

        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          outcome = await result.current.deploy();
        });
        await settle();

        expect(outcome).toEqual({ status: 'failed' });
        expect(instanceData.storedDraft?.content).toBe('streams: not deployed');
        expect(result.current.mode).toBe('edit');
        expect(result.current.displayContent).toBe('streams: not deployed');
        expect(result.current.isDeploying).toBe(false);
        expect(toast.error).toHaveBeenCalledTimes(1);
        expect(toast.error).toHaveBeenCalledWith('Deployment failed', { description: 'Plan limit reached' });
      });

      it('keeps the issues when a confirmed deployment isn’t accepted', async () => {
        const instanceData = createInstance({
          syncConfig: deployed(),
          validate: () => ({ errors: [{ level: 'warning', message: 'Unused stream' }] })
        });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: with issues');
        await act(async () => {
          await result.current.deploy();
        });

        instanceData.failNextDeployment(new Error('Plan limit reached'));
        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          outcome = await result.current.deploy({ skipValidation: true });
        });

        expect(outcome).toEqual({ status: 'failed' });
        expect(result.current.validationResult?.errors).toEqual([{ level: 'warning', message: 'Unused stream' }]);
      });

      it('asks before deploying content with issues, and deploys it once confirmed', async () => {
        const instanceData = createInstance({
          syncConfig: deployed(),
          validate: () => ({ errors: [{ level: 'warning', message: 'Unused stream' }] })
        });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: with issues');

        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          outcome = await result.current.deploy();
        });

        expect(instanceData.deployedContents).toEqual([]);
        expect(outcome).toEqual({
          status: 'needs-confirmation',
          result: { content: 'streams: with issues', errors: [{ level: 'warning', message: 'Unused stream' }] }
        });
        expect(result.current.validationResult?.errors).toEqual([{ level: 'warning', message: 'Unused stream' }]);
        expect(result.current.isDeploying).toBe(false);

        await act(async () => {
          outcome = await result.current.deploy({ skipValidation: true });
        });
        await settle();

        expect(outcome).toEqual({ status: 'deployed' });
        expect(instanceData.deployedContents).toEqual(['streams: with issues']);
        expect(instanceData.validatedContents, 'confirmed content isn’t validated again').toEqual([
          'streams: with issues'
        ]);
        expect(instanceData.storedDraft).toBeNull();
        expect(result.current.validationResult).toBeNull();
        expect(
          instanceData.trackedEvents.filter((event) => event.name === 'sync-config-deploy'),
          'one deployment is tracked once'
        ).toHaveLength(1);
      });

      it('asks before deploying when validation couldn’t run', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        instanceData.failNextValidation(new Error('Service unavailable'));
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: unvalidated');

        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          outcome = await result.current.deploy();
        });

        expect(instanceData.deployedContents).toEqual([]);
        expect(outcome?.status).toBe('needs-confirmation');
        expect(result.current.validationResult?.errors[0]?.message).toMatch(/Error details: Service unavailable$/);
      });

      it.each([
        { capability: 'deploySyncConfig', status: 'unknown' as const },
        { capability: 'deploySyncConfig', status: 'unavailable' as const },
        { capability: 'validateSyncConfig', status: 'unknown' as const }
      ])('deploys nothing while $capability is $status', async ({ capability, status }) => {
        const instanceData = createInstance({
          syncConfig: deployed(),
          capabilities: { [capability]: { status, reason: 'Not now' } }
        });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');

        await act(async () => {
          await result.current.deploy();
        });
        await act(async () => {
          await result.current.deploy({ skipValidation: true });
        });

        expect(instanceData.deployedContents).toEqual([]);
        expect(instanceData.validatedContents).toEqual([]);
      });

      it('deploys once when asked twice while deploying', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const releaseDeployment = instanceData.holdDeployments();
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');

        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = result.current.deploy();
        });
        await settle();
        await act(async () => {
          await result.current.deploy();
        });
        await act(async () => {
          await releaseDeployment();
          await deployment;
        });

        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
      });

      it('keeps Deploy held after leaving the editor and coming back while it deploys', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const releaseDeployment = instanceData.holdDeployments();
        const firstVisit = await renderEditor(instanceData);
        typeDraft(firstVisit.result, 'streams: to deploy');
        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = firstVisit.result.current.deploy();
        });
        await settle();

        firstVisit.unmount();
        const { result } = renderHookWithInstanceData(() => useSyncConfigEditor(), {
          instanceData,
          queryClient: firstVisit.queryClient
        });
        await settle();

        expect(result.current.isDeploying, 'the deployment started on the first visit is still running').toBe(true);
        await act(async () => {
          expect(await result.current.deploy()).toEqual({ status: 'skipped' });
          expect(await result.current.deploy({ skipValidation: true })).toEqual({ status: 'skipped' });
        });

        await act(async () => {
          await releaseDeployment();
          await deployment;
        });
        await settle();

        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
        expect(instanceData.storedDraft).toBeNull();
        expect(result.current.isDeploying).toBe(false);
      });

      it('edits typed after coming back during a deployment survive it', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const releaseDeployment = instanceData.holdDeployments();
        const firstVisit = await renderEditor(instanceData);
        typeDraft(firstVisit.result, 'streams: to deploy');
        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = firstVisit.result.current.deploy();
        });
        await settle();

        firstVisit.unmount();
        const { result } = renderHookWithInstanceData(() => useSyncConfigEditor(), {
          instanceData,
          queryClient: firstVisit.queryClient
        });
        await settle();
        typeDraft(result, 'streams: typed after coming back');
        await act(async () => {
          await vi.advanceTimersByTimeAsync(SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS);
        });
        await settle();

        await act(async () => {
          await releaseDeployment();
          await deployment;
        });
        await settle();

        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
        expect(instanceData.storedDraft?.content, 'the newer draft isn’t deleted with the deployed one').toBe(
          'streams: typed after coming back'
        );
        expect(result.current.displayContent).toBe('streams: typed after coming back');
        expect(result.current.hasChanges, 'leaving still warns about the newer draft').toBe(true);
      });

      it('keeps edits typed while a deployment runs', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const releaseDeployment = instanceData.holdDeployments();
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');
        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = result.current.deploy();
        });
        await settle();

        act(() => {
          result.current.saveDraft('streams: typed while deploying');
        });
        await act(async () => {
          await releaseDeployment();
          await deployment;
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS);
        });
        await settle();

        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
        expect(instanceData.storedDraft?.content).toBe('streams: typed while deploying');
        expect(result.current.mode).toBe('edit');
        expect(result.current.displayContent).toBe('streams: typed while deploying');
      });

      it('deploys once when asked again while the draft is still being saved', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: to deploy');
        const releaseSave = instanceData.holdDraftSaves();

        let first: Promise<SyncConfigDeployOutcome> | undefined;
        let second: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          first = result.current.deploy();
          second = result.current.deploy();
        });
        await act(async () => {
          await releaseSave();
          await Promise.all([first, second]);
        });

        expect(instanceData.validatedContents).toEqual(['streams: to deploy']);
        expect(instanceData.deployedContents).toEqual(['streams: to deploy']);
      });

      it('clears only its own instance’s draft when a deployment finishes after switching instance', async () => {
        const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed() });
        const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
        const releaseDeployment = first.holdDeployments();
        const { result, setInstanceData } = await renderEditor(first);
        typeDraft(result, 'streams: for the first');

        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = result.current.deploy();
        });
        await settle();

        act(() => {
          setInstanceData(second);
        });
        await settle();
        expect(result.current.isDeploying, 'the other instance isn’t deploying').toBe(false);
        typeDraft(result, 'streams: for the second');

        await act(async () => {
          await releaseDeployment();
          await deployment;
        });
        await settle();

        expect(first.deployedContents).toEqual(['streams: for the first']);
        expect(first.storedDraft).toBeNull();
        expect(second.deployedContents).toEqual([]);
        expect(result.current.mode).toBe('edit');
        expect(result.current.displayContent).toBe('streams: for the second');
      });

      it('keeps a deployment’s validation issues with the instance it was deploying', async () => {
        const first = createInstance({
          instanceId: 'instance_1',
          syncConfig: deployed(),
          validate: () => ({ errors: [{ level: 'fatal', message: 'Broken' }] })
        });
        const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
        const releaseValidation = first.holdValidations();
        const { result, setInstanceData } = await renderEditor(first);
        typeDraft(result, 'streams: broken');

        let deployment: Promise<SyncConfigDeployOutcome> | undefined;
        act(() => {
          deployment = result.current.deploy();
        });
        await settle();
        act(() => {
          setInstanceData(second);
        });
        await settle();

        let outcome: SyncConfigDeployOutcome | undefined;
        await act(async () => {
          await releaseValidation();
          outcome = await deployment;
        });

        expect(outcome?.status).toBe('needs-confirmation');
        expect(first.deployedContents).toEqual([]);
        expect(second.deployedContents).toEqual([]);
        expect(result.current.validationResult, 'the editor shown now has no issues to confirm').toBeNull();
      });
    });

    describe('migrating Sync Rules', () => {
      const syncRulesInstance = (options: InMemoryInstanceDataOptions = {}) =>
        createInstance({ syncConfig: deployed(SYNC_RULES), ...options });

      it('offers the migration once the migrator loads, for deployed Sync Rules only', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { result: syncRules } = await renderEditor(syncRulesInstance());
        expect(syncRules.current.canMigrateSyncRules).toBe(true);

        const { result: syncStreams } = await renderEditor(createInstance({ syncConfig: deployed() }));
        expect(syncStreams.current.canMigrateSyncRules).toBe(false);

        const { result: unloadable } = await renderEditor(
          syncRulesInstance({ syncRulesMigrator: new Error('Failed to fetch the migrator') })
        );
        expect(unloadable.current.canMigrateSyncRules).toBe(false);
      });

      it.each([{ status: 'unknown' as const }, { status: 'unavailable' as const }])(
        'neither offers nor runs the migration while editing is $status',
        async (capability) => {
          const instanceData = syncRulesInstance({ capabilities: { editSyncConfig: capability } });
          const { result } = await renderEditor(instanceData);

          expect(result.current.canMigrateSyncRules).toBe(false);
          let outcome: SyncRulesMigrationOutcome | undefined;
          await act(async () => {
            outcome = await result.current.migrateSyncRules();
          });
          expect(outcome).toEqual({ status: 'skipped' });
          expect(instanceData.draftWrites).toEqual([]);
        }
      );

      it('opens the migrated Sync Streams as the draft, replacing the previous draft', async () => {
        const instanceData = syncRulesInstance({
          draft: { content: 'bucket_definitions: {}' },
          syncRulesMigrator: { syncRulesToSyncStreams: () => ({ type: 'success', result: MIGRATED }) }
        });
        const { result } = await renderEditor(instanceData);

        let outcome: SyncRulesMigrationOutcome | undefined;
        await act(async () => {
          outcome = await result.current.migrateSyncRules();
        });
        await settle();

        expect(outcome).toEqual({ status: 'migrated' });
        expect(toast.success).toHaveBeenCalledWith(
          'Sync Streams draft created successfully. Validate and deploy for changes to take effect.'
        );
        expect(instanceData.draftWrites).toEqual([{ type: 'discard' }, { type: 'save', content: MIGRATED }]);
        expect(result.current.mode).toBe('edit');
        expect(result.current.displayContent).toBe(MIGRATED);
        expect(result.current.validationResult).toBeNull();
      });

      it('opens the Sync Rules with why they couldn’t be migrated', async () => {
        const instanceData = syncRulesInstance({
          syncRulesMigrator: {
            syncRulesToSyncStreams: () => ({
              type: 'error',
              internalMessage: 'Compiler failed',
              diagnostics: [{ startOffset: SYNC_RULES.indexOf('lists'), length: 5, message: 'Unsupported query' }]
            })
          }
        });
        const { result } = await renderEditor(instanceData);

        let outcome: SyncRulesMigrationOutcome | undefined;
        await act(async () => {
          outcome = await result.current.migrateSyncRules();
        });
        await settle();

        expect(outcome?.status).toBe('incomplete');
        expect(toast.error).toHaveBeenCalledWith(
          'Migration could not complete. Review the validation panel for details.'
        );
        expect(result.current.displayContent).toBe(SYNC_RULES);
        expect(result.current.validationResult).toEqual({
          content: SYNC_RULES,
          errors: [expect.objectContaining({ level: 'fatal', message: 'Unsupported query', lineNumber: 4 })]
        });
      });

      it('opens the Sync Rules with a fatal issue when the migrator fails', async () => {
        const instanceData = syncRulesInstance({
          syncRulesMigrator: {
            syncRulesToSyncStreams: () => {
              throw new Error('wasm trap');
            }
          }
        });
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { result } = await renderEditor(instanceData);

        await act(async () => {
          await result.current.migrateSyncRules();
        });
        await settle();

        expect(result.current.validationResult?.errors).toEqual([
          { level: 'fatal', message: 'Sync Rules migration failed. Please try again later.' }
        ]);
      });

      it('keeps a migration that finishes after switching instance with its own instance', async () => {
        const first = syncRulesInstance({ instanceId: 'instance_1' });
        const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
        const migrator = { syncRulesToSyncStreams: () => ({ type: 'success' as const, result: MIGRATED }) };
        let releaseMigrator: () => void = () => undefined;
        // Loads at once to offer the migration, then slowly for the migration itself.
        vi.spyOn(first, 'loadSyncRulesMigrator')
          .mockResolvedValueOnce(migrator)
          .mockImplementationOnce(
            () =>
              new Promise((resolve) => {
                releaseMigrator = () => resolve(migrator);
              })
          );
        const { result, setInstanceData } = await renderEditor(first);

        let migration: Promise<SyncRulesMigrationOutcome> | undefined;
        act(() => {
          migration = result.current.migrateSyncRules();
        });
        await settle();
        expect(result.current.isMigratingSyncRules).toBe(true);

        act(() => {
          setInstanceData(second);
        });
        await settle();
        expect(result.current.isMigratingSyncRules).toBe(false);

        await act(async () => {
          releaseMigrator();
          await migration;
        });
        await settle();

        expect(first.storedDraft?.content).toBe(MIGRATED);
        expect(toast.success, 'the instance shown now didn’t migrate').not.toHaveBeenCalled();
        expect(second.draftWrites).toEqual([]);
        expect(result.current.mode).toBe('view');
        expect(result.current.displayContent).toBe('streams: second');
      });
    });

    describe('editing', () => {
      it.each([{ status: 'unknown' as const }, { status: 'unavailable' as const }])(
        'blocks new edits, validation, deployment and migration while editing is $status',
        async (capability) => {
          const instanceData = createInstance({
            syncConfig: deployed(SYNC_RULES),
            draft: { content: 'streams: kept' },
            capabilities: { editSyncConfig: capability }
          });
          const { result } = await renderEditor(instanceData);

          act(() => {
            result.current.saveDraft('streams: forbidden');
          });
          await act(async () => {
            await result.current.validate('streams: forbidden');
            await result.current.deploy();
            await result.current.deploy({ skipValidation: true });
            expect(await result.current.migrateSyncRules()).toEqual({ status: 'skipped' });
          });
          await act(async () => {
            await vi.advanceTimersByTimeAsync(500);
          });

          expect(instanceData.storedDraft?.content).toBe('streams: kept');
          expect(instanceData.draftWrites).toEqual([]);
          expect(instanceData.validatedContents).toEqual([]);
          expect(instanceData.deployedContents).toEqual([]);
          expect(instanceData.trackedEvents).toEqual([]);
        }
      );

      it('persists edits authored before edit permission is lost and ignores later edits', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result, setInstanceData } = await renderEditor(instanceData);
        typeDraft(result, 'streams: permitted');

        act(() => {
          setInstanceData({
            ...instanceData,
            capabilities: { ...instanceData.capabilities, editSyncConfig: { status: 'unavailable' } }
          });
        });
        act(() => {
          result.current.saveDraft('streams: forbidden');
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(500);
        });

        expect(instanceData.storedDraft?.content).toBe('streams: permitted');
        expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: permitted' }]);
      });

      it('flushes permitted pending edits without accepting replacement content after permission is lost', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result, setInstanceData } = await renderEditor(instanceData);
        typeDraft(result, 'streams: permitted');
        act(() => {
          setInstanceData({
            ...instanceData,
            capabilities: { ...instanceData.capabilities, editSyncConfig: { status: 'unavailable' } }
          });
        });

        await act(async () => {
          expect(await result.current.flushDraft('streams: forbidden')).toBe('streams: permitted');
        });

        expect(instanceData.storedDraft?.content).toBe('streams: permitted');
        expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: permitted' }]);
      });

      it.each(['validate', 'deploy'] as const)(
        'finishes a permitted %s action after edit permission is lost',
        async (action) => {
          const instanceData = createInstance({ syncConfig: deployed() });
          const releaseValidation = instanceData.holdValidations();
          const { result, setInstanceData } = await renderEditor(instanceData);
          typeDraft(result, 'streams: permitted');
          let operation: Promise<unknown> | undefined;
          act(() => {
            operation = result.current[action]();
          });
          await settle();
          expect(result.current.isValidating).toBe(true);

          act(() => {
            setInstanceData({
              ...instanceData,
              capabilities: { ...instanceData.capabilities, editSyncConfig: { status: 'unavailable' } }
            });
          });
          await act(async () => {
            await releaseValidation();
            await operation;
          });
          await settle();

          expect(instanceData.validatedContents).toEqual(['streams: permitted']);
          if (action === 'deploy') {
            expect(instanceData.deployedContents).toEqual(['streams: permitted']);
            expect(instanceData.storedDraft).toBeNull();
            expect(result.current.mode).toBe('view');
          } else {
            expect(result.current.validationResult?.content).toBe('streams: permitted');
            expect(await operation).toMatchObject({ status: 'validated' });
          }
        }
      );

      it.each([{ status: 'unknown' as const }, { status: 'unavailable' as const }])(
        'stays on the deployed sync config and keeps the draft while editing is $status',
        async (capability) => {
          const instanceData = createInstance({
            syncConfig: deployed(),
            draft: { content: 'streams: kept' },
            capabilities: { editSyncConfig: capability }
          });
          const { result } = await renderEditor(instanceData);

          act(() => {
            result.current.setMode('edit');
          });
          await act(async () => {
            await result.current.discardDraft();
          });

          expect(result.current.mode).toBe('view');
          expect(instanceData.storedDraft?.content).toBe('streams: kept');
        }
      );

      it('forgets the validation result along with a discarded draft', async () => {
        const instanceData = createInstance({ syncConfig: deployed() });
        const { result } = await renderEditor(instanceData);
        typeDraft(result, 'streams: newest');
        await act(async () => {
          await result.current.validate();
        });

        await act(async () => {
          await result.current.discardDraft();
        });

        expect(result.current.validationResult).toBeNull();
        expect(result.current.mode).toBe('view');
      });
    });
  }
);
