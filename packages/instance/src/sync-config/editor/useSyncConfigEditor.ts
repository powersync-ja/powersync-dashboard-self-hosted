/**
 * @fileoverview The Sync Config editor: reading, drafting, validating, migrating and deploying
 * @module sync-config/editor/useSyncConfigEditor
 *
 * An editor belongs to one instance; an app that switches instance mounts a new one. An async
 * result (a validation, a migration, a deployment) that finishes after the editor closed still acts
 * on its own instance, but shows nothing. Whether a deployment is running outlives the editor.
 */

import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { InstanceData } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';
import {
  buildValidationResult,
  compilerErrorToValidationResult,
  type ValidationResult,
  validationFailureResult
} from '../validation/sync-config-validation';
import { MIGRATION_FAILED, MIGRATION_INCOMPLETE, MIGRATION_SUCCEEDED } from './sync-config-editor.constants';
import { getSyncConfigEditorCapabilities } from './sync-config-editor-capabilities';
import type { EditorMode } from './sync-config-editor.types';
import { errorMessageOr } from '../../instance-data/error-message';
import { useInstanceAction } from '../../instance-data/useInstanceAction';
import { useIsMountedRef } from './useIsMountedRef';
import { useSyncConfigFormat } from '../data/sync-config-query';
import { syncConfigTerm } from '../terminology';
import { isSameSyncConfig } from './is-same-sync-config';
import { type SyncConfigDocument, useSyncConfigDocument } from './useSyncConfigDocument';

export interface SyncConfigEditor extends Omit<SyncConfigDocument, 'openDraft'> {
  /** Takes a new edit while the `editSyncConfig` capability is available. */
  saveDraft: (content: string) => void;
  /** Flushes existing edits; accepts replacement content only while editing is available. */
  flushDraft: (content?: string) => Promise<string>;
  /**
   * Cancels pending saves, deletes the draft and its validation result, and returns to the
   * deployed sync config. Requires the `editSyncConfig` capability.
   *
   * The editor also does this by itself when the instance starts running the draft — on opening,
   * or when the deployed sync config changes — however it got there: deployed here, deployed
   * elsewhere, or applied through the instance's own configuration.
   */
  discardDraft: () => Promise<void>;
  /** Switches mode. Editing and comparing require the `editSyncConfig` capability. */
  setMode: (mode: EditorMode) => void;

  /** The latest validation of this instance's sync config, or why it couldn't run */
  validationResult: ValidationResult | null;
  isValidating: boolean;
  /**
   * Saves the latest content and validates it. Requires editing and validation capabilities.
   * Resolves to the result, or `skipped` when it didn't run or a later validation replaced it.
   */
  validate: (content?: string) => Promise<SyncConfigValidateOutcome>;
  /** Forgets the validation result. */
  dismissValidation: () => void;

  /** Whether a deployment to the instance shown is running, including validating first */
  isDeploying: boolean;
  /**
   * Saves the latest content, validates it unless `skipValidation`, and deploys it if it has no
   * issues; otherwise resolves to `needs-confirmation` with the issues, for the person to confirm.
   * A deployment clears the draft; a failed one keeps it and says why once. Requires editing,
   * validation and deployment capabilities.
   */
  deploy: (options?: SyncConfigDeployOptions) => Promise<SyncConfigDeployOutcome>;

  /** Whether the deployed Sync Rules can be migrated to Sync Streams */
  canMigrateSyncRules: boolean;
  isMigratingSyncRules: boolean;
  /**
   * Discards the draft and opens the deployed Sync Rules migrated to Sync Streams as a new draft.
   * When the migration can't complete, opens the Sync Rules as the draft and resolves to
   * `incomplete` with the reasons. Says how it went while its instance is still shown.
   */
  migrateSyncRules: () => Promise<SyncRulesMigrationOutcome>;
}

/** `skipped`: validation didn't run, or a later one replaced it. */
export type SyncConfigValidateOutcome = { status: 'skipped' } | { status: 'validated'; result: ValidationResult };

export interface SyncConfigDeployOptions {
  /** Deploys without validating, after the person confirmed deploying content with issues. */
  skipValidation?: boolean;
}

/**
 * `skipped`: not allowed, or a deployment is already running. `needs-confirmation`: validation
 * found issues or couldn't run. `failed`: the instance didn't accept it, already reported once.
 */
export type SyncConfigDeployOutcome =
  | { status: 'skipped' }
  | { status: 'needs-confirmation'; result: ValidationResult }
  | { status: 'failed' }
  | { status: 'deployed' };

/** `incomplete`: the Sync Rules opened as the draft instead, with why in `result`. */
export type SyncRulesMigrationOutcome =
  | { status: 'skipped' }
  | { status: 'migrated' }
  | { status: 'incomplete'; result: ValidationResult };

interface ValidationRun {
  /** False when validation couldn't run, as opposed to finding issues */
  hasRun: boolean;
  result: ValidationResult;
}

const SKIPPED = { status: 'skipped' } as const;

/** No deployed sync config has been checked against the draft yet. */
const UNCHECKED = Symbol('unchecked');

const describeDeploymentFailure = (error: unknown) =>
  errorMessageOr(error, 'The deployment was not accepted. Please try again.');

export function useSyncConfigEditor(): SyncConfigEditor {
  const instanceData = useInstanceData();
  const { capabilities, loadSyncRulesMigrator } = instanceData;
  const syncConfigFormat = useSyncConfigFormat();
  const queryClient = useQueryClient();

  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [hasMigrator, setHasMigrator] = useState(false);
  // Counts validations started, so only the latest one's result is shown.
  const latestValidationRef = useRef(0);
  const isMountedRef = useIsMountedRef();

  // Read from the mutation cache, so a deployment started before the editor last closed counts.
  const isDeploying = useIsMutating({ mutationKey: instanceDataKeys.action(instanceData.instanceId, 'deploy') }) > 0;
  const { openDraft, ...document } = useSyncConfigDocument({ isDeploying });
  const {
    isLoading,
    error,
    draftContent,
    deployedContent,
    hasDeployed,
    flushDraft: flushDocumentDraft,
    saveDraft: saveDocumentDraft,
    discardDraft: discardDocumentDraft,
    setMode: setDocumentMode
  } = document;

  const { canEdit, canValidate, canDeploy } = getSyncConfigEditorCapabilities(capabilities);
  const shouldOfferMigration = hasDeployed && syncConfigFormat === 'sync-rules';
  const canMigrateSyncRules = canEdit && shouldOfferMigration && hasMigrator;

  const setMode = (mode: EditorMode) => {
    if (mode !== 'view' && !canEdit) {
      return;
    }
    setDocumentMode(mode);
  };

  const discardDraft = async () => {
    if (!canEdit) {
      return;
    }
    setValidationResult(null);
    await discardDocumentDraft();
  };

  const saveDraft = (content: string) => {
    if (canEdit) {
      saveDocumentDraft(content);
    }
  };

  const flushDraft = (content?: string) => flushDocumentDraft(canEdit ? content : undefined);

  const validating = useInstanceAction(
    'validate',
    async ({ target, content }: { target: InstanceData; content: string }): Promise<ValidationRun> => {
      try {
        const response = await target.validateSyncConfig(content);
        return { hasRun: true, result: buildValidationResult(content, response) };
      } catch (error) {
        return { hasRun: false, result: validationFailureResult(error) };
      }
    }
  );

  const deploying = useInstanceAction(
    'deploy',
    async ({ target, skipValidation }: { target: InstanceData; skipValidation: boolean }) => {
      const content = await flushDraft();
      if (!skipValidation) {
        const run = await validating.run({ target, content });
        if (!run.hasRun || run.result.errors.length > 0) {
          setValidationResult(run.result);
          return { status: 'needs-confirmation' as const, result: run.result };
        }
      }

      try {
        await target.deploySyncConfig(content);
      } catch (error) {
        // A failed deployment keeps the draft and any issues found, so neither is lost with it.
        toast.error('Deployment failed', { description: describeDeploymentFailure(error) });
        return { status: 'failed' as const };
      }
      setValidationResult(null);
      // Accepted is accepted: failing to read the new state again doesn't undo the deployment.
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: instanceDataKeys.syncConfig(target.instanceId), exact: true }),
        queryClient.invalidateQueries({ queryKey: instanceDataKeys.diagnostics(target.instanceId), exact: true })
      ]);
      // Only the deployed draft goes: edits made since, here or in an editor opened after this
      // one closed, are newer work.
      await discardDocumentDraft({ ifContent: content });
      return { status: 'deployed' as const };
    }
  );

  const migrating = useInstanceAction('migrate', async (target: InstanceData): Promise<SyncRulesMigrationOutcome> => {
    if (!deployedContent) {
      return SKIPPED;
    }
    await discardDraft();

    let outcome: SyncRulesMigrationOutcome;
    try {
      const migration = (await target.loadSyncRulesMigrator()).syncRulesToSyncStreams(deployedContent);
      outcome =
        migration.type === 'success'
          ? { status: 'migrated' }
          : { status: 'incomplete', result: compilerErrorToValidationResult(deployedContent, migration) };
      openDraft(migration.type === 'success' ? migration.result : deployedContent);
    } catch (error) {
      console.error('Failed to migrate Sync Rules', error);
      outcome = { status: 'incomplete', result: { content: deployedContent, errors: MIGRATION_FAILED } };
      openDraft(deployedContent);
    }
    setValidationResult(outcome.status === 'incomplete' ? outcome.result : null);

    if (isMountedRef.current) {
      if (outcome.status === 'migrated') {
        toast.success(MIGRATION_SUCCEEDED);
      } else {
        toast.error(MIGRATION_INCOMPLETE);
      }
    }
    return outcome;
  });

  // A draft the instance already runs carries no work: it reached the instance, by a deploy from
  // anywhere or through the instance's own configuration. Checked only when the deployed sync config
  // is first read or changes, never on an edit, so editing back to the deployed content keeps the
  // draft open. A deployment from this editor clears its own draft.
  const checkedDeployedContentRef = useRef<string | null | typeof UNCHECKED>(UNCHECKED);
  useEffect(() => {
    if (isLoading || error || isDeploying || !canEdit) {
      return;
    }
    if (checkedDeployedContentRef.current === deployedContent) {
      return;
    }
    checkedDeployedContentRef.current = deployedContent;
    if (deployedContent === null || draftContent === null || !isSameSyncConfig(draftContent, deployedContent)) {
      return;
    }
    // Conditional, so edits made since the draft was read are kept.
    void discardDocumentDraft({ ifContent: draftContent }).then(() => {
      if (!isMountedRef.current) {
        return;
      }
      setValidationResult(null);
      toast.success('Draft cleared', {
        description: `It matches the deployed ${syncConfigTerm(syncConfigFormat)}.`
      });
    });
  }, [
    canEdit,
    deployedContent,
    discardDocumentDraft,
    draftContent,
    error,
    isDeploying,
    isLoading,
    isMountedRef,
    syncConfigFormat
  ]);

  // The migrator loads on demand; the migration is only offered once it has.
  useEffect(() => {
    if (!shouldOfferMigration) {
      return;
    }
    let isCancelled = false;
    loadSyncRulesMigrator()
      .then(() => {
        if (!isCancelled) {
          setHasMigrator(true);
        }
      })
      .catch((error: unknown) => {
        console.error('Failed to load the Sync Rules migrator', error);
        if (!isCancelled) {
          setHasMigrator(false);
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [loadSyncRulesMigrator, shouldOfferMigration]);

  const validate = async (content?: string): Promise<SyncConfigValidateOutcome> => {
    const target = instanceData;
    if (!canValidate) {
      return SKIPPED;
    }
    target.track?.({ name: 'sync-config-validate' });
    const validationRun = ++latestValidationRef.current;

    const syncConfig = await flushDraft(content);
    const { result } = await validating.run({ target, content: syncConfig });
    if (validationRun !== latestValidationRef.current) {
      return SKIPPED;
    }
    setValidationResult(result);
    return { status: 'validated', result };
  };

  const deploy = async ({ skipValidation = false }: SyncConfigDeployOptions = {}): Promise<SyncConfigDeployOutcome> => {
    const target = instanceData;
    // Checked against the mutation cache, so a deployment started before leaving the page counts.
    if (!canDeploy || deploying.isRunningNow()) {
      return SKIPPED;
    }
    if (!skipValidation) {
      target.track?.({ name: 'sync-config-deploy' });
    }
    // Claimed before the draft is saved, so a second click while it saves doesn't deploy twice.
    return deploying.run({ target, skipValidation });
  };

  const migrateSyncRules = async (): Promise<SyncRulesMigrationOutcome> => {
    const target = instanceData;
    if (!canMigrateSyncRules || !deployedContent || migrating.isRunningNow()) {
      return SKIPPED;
    }
    return migrating.run(target);
  };

  return {
    ...document,
    saveDraft,
    flushDraft,
    setMode,
    discardDraft,
    validationResult,
    isValidating: validating.isRunning,
    validate,
    dismissValidation: () => setValidationResult(null),
    isDeploying,
    deploy,
    canMigrateSyncRules,
    isMigratingSyncRules: migrating.isRunning,
    migrateSyncRules
  };
}
