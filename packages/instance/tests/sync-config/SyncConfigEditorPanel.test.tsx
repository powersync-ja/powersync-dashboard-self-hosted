/**
 * The Sync Config editor as people use it: which actions are offered, why some aren't, and what
 * the app adds. Monaco is stood in for by a text area.
 */

import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Capability, InstanceCapabilities } from '../../src/instance-data/InstanceData';
import { SyncConfigEditorPanel } from '../../src/sync-config/editor/SyncConfigEditorPanel';
import { useSyncConfigEditor } from '../../src/sync-config/editor/useSyncConfigEditor';
import { buildServiceDiagnostics } from '../../src/testing/diagnostics-fixtures';
import { createInMemoryInstanceData, type InMemoryInstanceDataOptions } from '../../src/testing/InMemoryInstanceData';
import { renderWithInstanceData } from '../lib/render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

vi.mock('../../src/sync-config/editor/monaco/SyncConfigMonacoEditor', () => ({
  SyncConfigMonacoEditor: ({
    value,
    readOnly,
    onChange
  }: {
    value?: string;
    readOnly?: boolean;
    onChange?: (value: string) => void;
  }) => (
    <textarea
      aria-label="Sync config"
      value={value ?? ''}
      readOnly={readOnly}
      onChange={(event) => onChange?.(event.target.value)}
    />
  )
}));

vi.mock('../../src/sync-config/editor/monaco/SyncConfigMonacoDiffEditor', () => ({
  SyncConfigMonacoDiffEditor: ({
    modified,
    readOnly,
    onModifiedChange
  }: {
    modified?: string;
    readOnly?: boolean;
    onModifiedChange?: (value: string) => void;
  }) => (
    <textarea
      aria-label="Sync config comparison"
      value={modified ?? ''}
      readOnly={readOnly}
      onChange={(event) => onModifiedChange?.(event.target.value)}
    />
  )
}));

const DEPLOYED = 'streams:\n  deployed:\n    query: SELECT * FROM lists\n';
const SYNC_RULES = 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n';
const MIGRATED = 'streams:\n  global:\n    query: SELECT * FROM lists\n';

interface AppActions {
  actions?: ReactNode;
  deployAction?: ReactNode;
}

function Editor({ actions, deployAction }: AppActions) {
  const editor = useSyncConfigEditor();
  return <SyncConfigEditorPanel editor={editor} actions={actions} deployAction={deployAction} />;
}

const renderPanel = (options: InMemoryInstanceDataOptions = {}, appActions: AppActions = {}) => {
  const instanceData = createInMemoryInstanceData({
    diagnostics: buildServiceDiagnostics(),
    syncConfig: { active: { content: DEPLOYED } },
    ...options
  });
  return { instanceData, ...renderWithInstanceData(<Editor {...appActions} />, { instanceData }) };
};

const unavailable = (reason: string): Capability => ({ status: 'unavailable', reason });

/** The tooltip a button shows, disabled or not. */
const tooltipOf = async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => {
  await user.hover(button.closest('[data-slot="tooltip-trigger"]') ?? button);
  return screen.findByRole('tooltip');
};

/** A button once the editor has loaded and enabled it; enabling replaces the element. */
const findEnabledButton = (name: string | RegExp) =>
  waitFor(() => {
    const button = screen.getByRole('button', { name });
    expect(button).toBeEnabled();
    return button;
  });

const startEditing = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await findEnabledButton(/^Edit/));
  await screen.findByRole('button', { name: 'Deploy' });
};

describe('SyncConfigEditorPanel', () => {
  beforeEach(() => {
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it('shows the deployed sync config read-only, and edits it on request', async () => {
    const user = userEvent.setup();
    const { instanceData } = renderPanel();

    const editor = await screen.findByRole('textbox', { name: 'Sync config' });
    await waitFor(() => expect(editor).toHaveValue(DEPLOYED));
    expect(editor).toHaveAttribute('readonly');

    await startEditing(user);

    expect(screen.getByRole('textbox', { name: 'Sync config' })).not.toHaveAttribute('readonly');
    expect(instanceData.trackedEvents).toContainEqual({ name: 'sync-config-edit' });
  });

  it('validates the draft and shows the result', async () => {
    const user = userEvent.setup();
    renderPanel();
    await startEditing(user);

    await user.click(screen.getByRole('button', { name: 'Validate' }));

    expect(await screen.findByText('✓ Valid: Sync Streams validation passed successfully')).toBeInTheDocument();
  });

  it.each<{ capability: keyof InstanceCapabilities; buttons: string[] }>([
    { capability: 'validateSyncConfig', buttons: ['Validate', 'Deploy'] },
    { capability: 'deploySyncConfig', buttons: ['Deploy'] }
  ])('explains why $buttons can’t be used when $capability is unavailable', async ({ capability, buttons }) => {
    const user = userEvent.setup();
    renderPanel({ capabilities: { [capability]: unavailable('Instance is deprovisioned') } });
    await startEditing(user);

    for (const name of buttons) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(await tooltipOf(user, button)).toHaveTextContent('Instance is deprovisioned');
      await user.unhover(button);
    }
  });

  it('holds Validate and Deploy disabled while it is unknown whether they can be used', async () => {
    const user = userEvent.setup();
    renderPanel({
      capabilities: { validateSyncConfig: { status: 'unknown' }, deploySyncConfig: { status: 'unknown' } }
    });
    await startEditing(user);

    expect(screen.getByRole('button', { name: 'Validate' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Deploy' })).toBeDisabled();
    expect(await tooltipOf(user, screen.getByRole('button', { name: 'Validate' }))).toHaveTextContent(
      'Validation is unavailable for this instance.'
    );
  });

  it('explains why the sync config can’t be edited, and keeps it read-only', async () => {
    const user = userEvent.setup();
    renderPanel({ capabilities: { editSyncConfig: unavailable('You don’t have permission to edit this instance.') } });

    const edit = await screen.findByRole('button', { name: 'Edit' });
    expect(edit).toBeDisabled();
    expect(await tooltipOf(user, edit)).toHaveTextContent('You don’t have permission to edit this instance.');
    expect(screen.getByRole('button', { name: 'View deployed' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Sync config' })).toHaveAttribute('readonly');
  });

  it('explains why Validate and Deploy can’t be used without the edit capability', async () => {
    const user = userEvent.setup();
    // Nothing deployed: the editor opens in edit mode even for someone who can't edit.
    renderPanel({
      syncConfig: {},
      capabilities: { editSyncConfig: unavailable('You don’t have permission to edit this instance.') }
    });

    const validate = await screen.findByRole('button', { name: 'Validate' });
    expect(validate).toBeDisabled();
    expect(await tooltipOf(user, validate)).toHaveTextContent('You don’t have permission to edit this instance.');
  });

  it('shows the app’s own actions in the action bar', async () => {
    renderPanel({}, { actions: <button type="button">Redeploy</button> });

    const actionBar = await screen.findByTestId('sync-config-action-bar');
    expect(within(actionBar).getByRole('button', { name: 'Redeploy' })).toBeInTheDocument();
  });

  it('shows the app’s own action in place of Deploy while editing', async () => {
    const user = userEvent.setup();
    renderPanel({}, { deployAction: <button type="button">Copy YAML</button> });

    await user.click(await findEnabledButton(/^Edit/));

    expect(await screen.findByRole('button', { name: 'Copy YAML' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Validate' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deploy' })).not.toBeInTheDocument();
  });

  it('doesn’t show the app’s action in place of Deploy while viewing', async () => {
    renderPanel({}, { deployAction: <button type="button">Copy YAML</button> });

    await findEnabledButton(/^Edit/);

    expect(screen.queryByRole('button', { name: 'Copy YAML' })).not.toBeInTheDocument();
  });

  it('says the sync config is deploying while the instance processes it', async () => {
    renderPanel({ syncConfig: { active: { content: DEPLOYED }, deploying: { content: 'streams: next' } } });

    expect(await screen.findByRole('heading', { name: 'Deploying Sync Streams' })).toBeInTheDocument();
  });

  it('asks before replacing a draft with migrated Sync Rules, then opens the migration', async () => {
    const user = userEvent.setup();
    const { instanceData } = renderPanel({
      syncConfig: { active: { content: SYNC_RULES } },
      draft: { content: 'bucket_definitions: {}' },
      syncRulesMigrator: { syncRulesToSyncStreams: () => ({ type: 'success', result: MIGRATED }) }
    });

    await user.click(await findEnabledButton('Migrate to Sync Streams'));
    expect(await screen.findByRole('alertdialog', { name: 'Discard Draft and Migrate' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Discard and Migrate' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Sync config' })).toHaveValue(MIGRATED));
    expect(instanceData.storedDraft?.content).toBe(MIGRATED);
    expect(toast.success).toHaveBeenCalledWith(
      'Sync Streams draft created successfully. Validate and deploy for changes to take effect.'
    );
  });

  it('names the migrated draft Sync Streams in the Validate tooltip and the validation dialog alike', async () => {
    const user = userEvent.setup();
    renderPanel({
      syncConfig: { active: { content: SYNC_RULES } },
      syncRulesMigrator: { syncRulesToSyncStreams: () => ({ type: 'success', result: MIGRATED }) },
      validate: () => ({ errors: [{ level: 'fatal', message: 'Unknown table' }] })
    });
    await user.click(await findEnabledButton('Migrate to Sync Streams'));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Sync config' })).toHaveValue(MIGRATED));

    const validate = await findEnabledButton('Validate');
    expect(await tooltipOf(user, validate)).toHaveTextContent('Validate Sync Streams syntax and configuration');
    await user.unhover(validate);
    await user.click(screen.getByRole('button', { name: 'Deploy' }));

    const dialog = await screen.findByRole('dialog', { name: 'Sync Streams Validation Failed' });
    expect(within(dialog).getByText(/errors were detected in your Sync Streams definitions/)).toBeInTheDocument();
  });

  it('names a validation result by the content validated, whichever mode is shown', async () => {
    const user = userEvent.setup();
    renderPanel({
      syncConfig: { active: { content: SYNC_RULES } },
      syncRulesMigrator: { syncRulesToSyncStreams: () => ({ type: 'success', result: MIGRATED }) }
    });
    await user.click(await findEnabledButton('Migrate to Sync Streams'));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Sync config' })).toHaveValue(MIGRATED));
    await user.click(await findEnabledButton('Validate'));
    expect(await screen.findByText('✓ Valid: Sync Streams validation passed successfully')).toBeInTheDocument();

    screen.getByRole('button', { name: 'Edit' }).focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('menuitem', { name: 'View deployed' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Sync config' })).toHaveValue(SYNC_RULES));
    expect(screen.getByText('✓ Valid: Sync Streams validation passed successfully')).toBeInTheDocument();
  });

  it('says why in the validation panel when migrating Sync Rules can’t complete', async () => {
    const user = userEvent.setup();
    renderPanel({
      syncConfig: { active: { content: SYNC_RULES } },
      syncRulesMigrator: {
        syncRulesToSyncStreams: () => ({
          type: 'error',
          internalMessage: 'Compiler failed',
          diagnostics: [{ startOffset: SYNC_RULES.indexOf('lists'), length: 5, message: 'Unsupported query' }]
        })
      }
    });

    await user.click(await findEnabledButton('Migrate to Sync Streams'));

    expect(await screen.findByText(/Unsupported query/)).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Migration could not complete. Review the validation panel for details.');
  });

  it('asks before deploying a draft with issues', async () => {
    const user = userEvent.setup();
    const { instanceData } = renderPanel({
      validate: () => ({ errors: [{ level: 'fatal', message: 'Unknown table' }] })
    });
    await startEditing(user);

    await user.click(screen.getByRole('button', { name: 'Deploy' }));

    const dialog = await screen.findByRole('dialog', { name: 'Sync Streams Validation Failed' });
    expect(within(dialog).getByText('Unknown table')).toBeInTheDocument();
    expect(instanceData.deployedContents).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Deploy Anyway' }));

    await waitFor(() => expect(instanceData.deployedContents).toEqual([DEPLOYED]));
    expect(instanceData.validatedContents, 'confirmed content isn’t validated again').toEqual([DEPLOYED]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('makes the comparison read-only when editing becomes unavailable', async () => {
    const user = userEvent.setup();
    const { instanceData, setInstanceData } = renderPanel({ draft: { content: 'streams: kept' } });
    await user.click(await findEnabledButton('View deployed'));
    await user.click(await screen.findByRole('menuitem', { name: 'View diff' }));
    const comparison = screen.getByRole('textbox', { name: 'Sync config comparison' });
    expect(comparison).not.toHaveAttribute('readonly');

    act(() => {
      setInstanceData({
        ...instanceData,
        capabilities: { ...instanceData.capabilities, editSyncConfig: unavailable('Editing permission removed') }
      });
    });

    expect(comparison).toHaveAttribute('readonly');
    await user.type(comparison, 'forbidden');
    expect(instanceData.storedDraft?.content).toBe('streams: kept');
    expect(instanceData.draftWrites).toEqual([]);
  });

  it.each(['editSyncConfig', 'validateSyncConfig', 'deploySyncConfig'] as const)(
    'blocks confirmation and explains why when %s changes while the deployment dialog is open',
    async (capability) => {
      const user = userEvent.setup();
      const { instanceData, setInstanceData } = renderPanel({
        validate: () => ({ errors: [{ level: 'fatal', message: 'Unknown table' }] })
      });
      await startEditing(user);
      await user.click(screen.getByRole('button', { name: 'Deploy' }));
      const dialog = await screen.findByRole('dialog', { name: 'Sync Streams Validation Failed' });
      expect(within(dialog).getByRole('button', { name: 'Deploy Anyway' })).toBeEnabled();

      act(() => {
        setInstanceData({
          ...instanceData,
          capabilities: { ...instanceData.capabilities, [capability]: unavailable('Permission removed') }
        });
      });

      const confirm = within(dialog).getByRole('button', { name: 'Deploy Anyway' });
      expect(confirm).toBeDisabled();
      expect(await tooltipOf(user, confirm)).toHaveTextContent('Permission removed');
      await user.click(confirm);
      expect(instanceData.deployedContents).toEqual([]);
      expect(dialog).toBeInTheDocument();
    }
  );
});
