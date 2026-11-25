import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSyncConfigEditor } from '../../src/sync-config/editor/useSyncConfigEditor';
import { SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS } from '../../src/sync-config/editor/useSyncConfigDraftBuffer';
import { SYNC_STREAMS_TEMPLATE } from '../../src/sync-config/sync-config-template';
import { SyncConfigState } from '../../src/sync-config/sync-config-state';
import { buildServiceDiagnostics, buildSyncConfigDiagnostics } from '../../src/testing/diagnostics-fixtures';
import {
  createInMemoryInstanceData,
  type InMemoryInstanceData,
  type InMemoryInstanceDataOptions
} from '../../src/testing/InMemoryInstanceData';
import { useInstanceData } from '../../src/instance-data/InstanceDataProvider';
import { renderHookWithInstanceData } from '../lib/render';

const DEPLOYED = 'streams:\n  deployed:\n    query: SELECT * FROM lists\n';
const PERSISTED = 'streams:\n  persisted:\n    query: SELECT * FROM todos\n';
const SYNC_RULES = 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n';

const createInstance = (options: InMemoryInstanceDataOptions = {}) =>
  createInMemoryInstanceData({ diagnostics: buildServiceDiagnostics(), ...options });

const deployed = (content = DEPLOYED, deployedAt?: Date) => ({ active: { content, deployedAt } });

const persistedDraft = (content = PERSISTED, savedAt = new Date('2026-03-19T08:00:00.000Z')) => ({ content, savedAt });

/** Lets queries resolve and the effects they trigger run. */
const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
};

const waitForTypingToPause = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(SYNC_CONFIG_DRAFT_SAVE_DEBOUNCE_MS);
  });

const renderEditor = async (instanceData: InMemoryInstanceData) => {
  // Keyed by instance, as an app that switches instance mounts a new editor.
  const rendered = renderHookWithInstanceData(() => useSyncConfigEditor(), { instanceData, isKeyedByInstance: true });
  await settle();
  return rendered;
};

describe('useSyncConfigEditor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('reading the deployed sync config', () => {
    it('shows the deployed sync config read-only once it loads', async () => {
      const instanceData = createInstance({ syncConfig: deployed() });
      const { result } = renderHookWithInstanceData(() => useSyncConfigEditor(), { instanceData });

      expect(result.current.isLoading).toBe(true);
      await settle();

      expect(result.current.isLoading).toBe(false);
      expect(result.current.mode).toBe('view');
      expect(result.current.hasDeployed).toBe(true);
      expect(result.current.displayContent).toBe(DEPLOYED);
      expect(result.current.selectedSource?.type).toBe('deployed');
    });

    it('shows the sync config that is deploying rather than the one it replaces', async () => {
      const instanceData = createInstance({
        syncConfig: { active: { content: DEPLOYED }, deploying: { content: PERSISTED } }
      });

      const { result } = await renderEditor(instanceData);

      expect(result.current.displayContent).toBe(PERSISTED);
    });

    it('follows a deployment made outside the editor', async () => {
      const instanceData = createInstance({ syncConfig: deployed() });
      const { result } = await renderEditor(instanceData);

      act(() => {
        instanceData.setSyncConfig(deployed(PERSISTED));
      });
      await settle();

      expect(result.current.displayContent).toBe(PERSISTED);
    });

    it('waits without reading while it is unknown whether the sync config can be shown', async () => {
      const instanceData = createInstance({
        syncConfig: deployed(),
        capabilities: { viewSyncConfig: { status: 'unknown' } }
      });
      const getSyncConfig = vi.spyOn(instanceData, 'getSyncConfig');

      const { result } = await renderEditor(instanceData);

      expect(result.current.isLoading).toBe(true);
      expect(result.current.error).toBeNull();
      expect(getSyncConfig).not.toHaveBeenCalled();
    });

    it('explains why the sync config can’t be shown', async () => {
      const instanceData = createInstance({
        syncConfig: deployed(),
        capabilities: { viewSyncConfig: { status: 'unavailable', reason: 'Requires PowerSync Service v1.20' } }
      });

      const { result } = await renderEditor(instanceData);

      expect(result.current.isLoading).toBe(false);
      expect(result.current.error?.message).toBe('Requires PowerSync Service v1.20');
      expect(result.current.hasDeployed).toBe(false);
    });

    it('reports a failed read as an error, without falling back to the template', async () => {
      const instanceData = createInstance({ syncConfig: deployed() });
      instanceData.failNextSyncConfig(new Error('Sync config could not be read'));

      const { result } = await renderEditor(instanceData);

      expect(result.current.error?.message).toBe('Sync config could not be read');
      expect(result.current.displayContent).toBe('');
    });
  });

  describe('starting points', () => {
    it('starts editing from the template without creating a draft when nothing is deployed', async () => {
      const instanceData = createInstance();

      const { result } = await renderEditor(instanceData);

      expect(result.current.mode).toBe('edit');
      expect(result.current.displayContent).toBe(SYNC_STREAMS_TEMPLATE);
      expect(result.current.hasChanges, 'the template is not an undeployed change').toBe(false);
      expect(instanceData.draftWrites, 'opening the editor must not create a draft').toEqual([]);
    });

    it('starts editing from the deployed config, and flushing that untouched copy creates no draft', async () => {
      const instanceData = createInstance({ syncConfig: deployed() });
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.setMode('edit');
      });
      await act(async () => {
        await result.current.flushDraft();
      });

      expect(result.current.displayContent).toBe(DEPLOYED);
      expect(result.current.hasChanges).toBe(false);
      expect(instanceData.draftWrites).toEqual([]);
    });

    it('opens edit mode on the persisted draft', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.setMode('edit');
      });

      expect(result.current.displayContent).toBe(PERSISTED);
      expect(result.current.hasChanges).toBe(true);
    });

    it('treats a leftover draft identical to the template as no changes', async () => {
      const instanceData = createInstance({ draft: persistedDraft(SYNC_STREAMS_TEMPLATE) });

      const { result } = await renderEditor(instanceData);

      expect(result.current.hasChanges, 'phantom template drafts from older versions must not warn').toBe(false);
    });

    it('starts an empty draft again from the template when nothing is deployed', async () => {
      const instanceData = createInstance({ draft: persistedDraft('') });

      const { result } = await renderEditor(instanceData);

      expect(result.current.mode).toBe('edit');
      expect(result.current.displayContent, 'an empty draft must not leave the editor blank').toBe(
        SYNC_STREAMS_TEMPLATE
      );
      expect(result.current.hasChanges).toBe(false);
      expect(instanceData.draftWrites).toEqual([]);
    });
  });

  describe('saving the draft', () => {
    it('creates the draft once typing pauses after an edit', async () => {
      const instanceData = createInstance();
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.saveDraft('streams: authored');
      });

      expect(result.current.hasChanges, 'an edit counts before it is saved').toBe(true);
      expect(result.current.isSaving).toBe(true);
      expect(instanceData.draftWrites).toEqual([]);

      await waitForTypingToPause();
      await settle();

      expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: authored' }]);
      expect(instanceData.storedDraft?.content).toBe('streams: authored');
      expect(result.current.isSaving).toBe(false);
      expect(result.current.hasDraft).toBe(true);
    });

    it('saves the latest edit straight away when flushed, and only once', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: newest');
      });
      let flushed = '';
      await act(async () => {
        flushed = await result.current.flushDraft();
      });
      await waitForTypingToPause();

      expect(flushed).toBe('streams: newest');
      expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: newest' }]);
    });

    it('keeps the newest edit on screen while an earlier save is still on its way', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
      });

      const release = instanceData.holdDraftSaves();
      act(() => {
        result.current.saveDraft('streams: first');
      });
      await waitForTypingToPause();
      act(() => {
        result.current.saveDraft('streams: second');
      });

      await act(async () => {
        await release();
      });
      await settle();

      expect(instanceData.storedDraft?.content, 'the first save has landed').toBe('streams: first');
      expect(result.current.displayContent, 'its echo must not overwrite the newer edit').toBe('streams: second');

      await waitForTypingToPause();
      await settle();

      expect(instanceData.storedDraft?.content).toBe('streams: second');
      expect(result.current.displayContent).toBe('streams: second');
    });

    it('does not put the template back over a flushed edit whose save hasn’t landed', async () => {
      const instanceData = createInstance();
      const { result } = await renderEditor(instanceData);

      const release = instanceData.holdDraftSaves();
      act(() => {
        result.current.saveDraft('streams: authored');
      });
      let flushing: Promise<string> | undefined;
      act(() => {
        flushing = result.current.flushDraft();
      });
      act(() => {
        result.current.setMode('view');
      });
      act(() => {
        result.current.setMode('edit');
      });

      expect(result.current.displayContent, 'a just-flushed edit must survive an edit-mode round trip').toBe(
        'streams: authored'
      );

      await act(async () => {
        await release();
        await flushing;
      });
    });

    it('saves an emptied draft as empty', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('');
      });
      await waitForTypingToPause();
      await settle();

      expect(result.current.displayContent).toBe('');
      expect(instanceData.storedDraft?.content).toBe('');
    });
  });

  describe('changes made elsewhere', () => {
    it('shows a draft changed in another tab while there are no local edits', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
      });

      act(() => {
        instanceData.changeDraftElsewhere('streams: from another tab');
      });
      await settle();

      expect(result.current.displayContent).toBe('streams: from another tab');
    });

    it('keeps unsaved local edits over a draft changed in another tab', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: local');
      });

      act(() => {
        instanceData.changeDraftElsewhere('streams: from another tab');
      });
      await settle();

      expect(result.current.displayContent).toBe('streams: local');

      await waitForTypingToPause();
      await settle();

      expect(instanceData.storedDraft?.content).toBe('streams: local');
    });
  });

  describe('discarding the draft', () => {
    it('reopens editing on the deployed config after a save echoes during discard', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      const releaseSave = instanceData.holdDraftSaves();
      let releaseDiscard = () => {};
      const discardGate = new Promise<void>((resolve) => {
        releaseDiscard = resolve;
      });
      const discard = instanceData.syncConfigDrafts.discard;
      instanceData.syncConfigDrafts.discard = async () => {
        await discardGate;
        await discard();
      };
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: unwanted');
      });
      await waitForTypingToPause();
      let discarded: Promise<void> | undefined;
      act(() => {
        discarded = result.current.discardDraft();
      });

      await act(async () => {
        await releaseSave();
      });
      // Let the earlier save's echo reach the editor while deletion is still pending.
      await settle();
      await act(async () => {
        releaseDiscard();
        await discarded;
      });
      await settle();

      expect(instanceData.storedDraft).toBeNull();
      act(() => {
        result.current.setMode('edit');
      });
      expect(result.current.displayContent, 'discarded content must not return when Edit is reopened').toBe(DEPLOYED);
      expect(result.current.hasChanges).toBe(false);
    });

    it('preserves edits made while an earlier draft is being discarded', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      let releaseDiscard = () => {};
      const discardGate = new Promise<void>((resolve) => {
        releaseDiscard = resolve;
      });
      const discard = instanceData.syncConfigDrafts.discard;
      instanceData.syncConfigDrafts.discard = async () => {
        await discardGate;
        await discard();
      };
      act(() => {
        result.current.setMode('edit');
      });
      let discarded: Promise<void> | undefined;
      act(() => {
        discarded = result.current.discardDraft();
      });
      act(() => {
        result.current.saveDraft('streams: newer work');
      });
      await waitForTypingToPause();

      await act(async () => {
        releaseDiscard();
        await discarded;
      });
      await settle();
      act(() => {
        result.current.setMode('edit');
      });

      expect(result.current.displayContent, 'cleanup must preserve work authored after the discard started').toBe(
        'streams: newer work'
      );
      expect(instanceData.storedDraft?.content).toBe('streams: newer work');
    });

    it('cancels the pending save, deletes the draft, and returns to the deployed config', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: unsaved');
      });

      await act(async () => {
        await result.current.discardDraft();
      });
      await waitForTypingToPause();
      await settle();

      expect(instanceData.draftWrites).toEqual([{ type: 'discard' }]);
      expect(instanceData.storedDraft).toBeNull();
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.mode).toBe('view');
      expect(result.current.displayContent).toBe(DEPLOYED);
    });

    it('is never undone by a save that was already on its way', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
      });

      const release = instanceData.holdDraftSaves();
      act(() => {
        result.current.saveDraft('streams: in flight');
      });
      await waitForTypingToPause();
      let discarded: Promise<void> | undefined;
      act(() => {
        discarded = result.current.discardDraft();
      });
      // Gives the discard every chance to reach the store before the slow save lands.
      await settle();

      await act(async () => {
        await release();
        await discarded;
      });
      await settle();

      expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: in flight' }, { type: 'discard' }]);
      expect(instanceData.storedDraft).toBeNull();
      expect(result.current.hasDraft).toBe(false);
    });
  });

  describe('clearing a draft the instance runs', () => {
    it('clears a draft the instance already runs when it opens, ignoring how the YAML was carried', async () => {
      // As read back from a `content: |` block in a configuration file: CRLF, trailing spaces, one newline.
      const carried = `${PERSISTED.trimEnd().replace(/\n/g, '  \r\n')}\r\n\r\n`;
      const instanceData = createInstance({ syncConfig: deployed(carried), draft: persistedDraft() });

      const { result } = await renderEditor(instanceData);
      await settle();

      expect(instanceData.storedDraft).toBeNull();
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.mode).toBe('view');
    });

    it('clears the draft once the instance starts running it', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      expect(result.current.hasDraft).toBe(true);

      act(() => {
        instanceData.setSyncConfig(deployed(PERSISTED));
      });
      await settle();
      await settle();

      expect(instanceData.storedDraft).toBeNull();
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.displayContent).toBe(PERSISTED);
    });

    it('keeps a draft that differs from what the instance runs, even only in a comment', async () => {
      const instanceData = createInstance({
        syncConfig: deployed(),
        draft: persistedDraft(`# Applied by hand\n${DEPLOYED}`)
      });

      const { result } = await renderEditor(instanceData);
      await settle();

      expect(result.current.hasDraft).toBe(true);
      expect(instanceData.draftWrites).toEqual([]);
    });

    it('keeps a draft edited back to the deployed content while editing', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft(DEPLOYED);
      });
      await waitForTypingToPause();
      await settle();

      expect(instanceData.storedDraft?.content).toBe(DEPLOYED);
      expect(result.current.mode).toBe('edit');
    });

    it('leaves the draft alone without the capability to edit it', async () => {
      const instanceData = createInstance({
        syncConfig: deployed(PERSISTED),
        draft: persistedDraft(),
        capabilities: { editSyncConfig: { status: 'unavailable', reason: 'Not allowed' } }
      });

      await renderEditor(instanceData);
      await settle();

      expect(instanceData.storedDraft?.content).toBe(PERSISTED);
    });
  });

  describe('navigation and instance switching', () => {
    it('saves an edit still waiting for typing to pause when the editor closes', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft() });
      const { result, unmount } = await renderEditor(instanceData);
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: before leaving');
      });

      unmount();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(instanceData.draftWrites).toEqual([{ type: 'save', content: 'streams: before leaving' }]);
      expect(instanceData.storedDraft?.content).toBe('streams: before leaving');
    });

    it('saves an edit waiting for typing to pause to the instance it was typed for', async () => {
      const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed(), draft: persistedDraft() });
      const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
      const { result, setInstanceData } = await renderEditor(first);
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: typed for the first');
      });

      act(() => {
        setInstanceData(second);
      });
      await waitForTypingToPause();
      await settle();

      expect(first.storedDraft?.content).toBe('streams: typed for the first');
      expect(second.draftWrites).toEqual([]);
    });

    it('shows the switched-to instance’s own config and draft, never the previous one’s', async () => {
      const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed(), draft: persistedDraft() });
      const second = createInstance({ instanceId: 'instance_2' });
      const rendered: Array<{ instanceId: string; displayContent: string; hasChanges: boolean }> = [];
      const { result, setInstanceData } = renderHookWithInstanceData(
        () => {
          const editor = useSyncConfigEditor();
          rendered.push({
            instanceId: useInstanceData().instanceId,
            displayContent: editor.displayContent,
            hasChanges: editor.hasChanges
          });
          return editor;
        },
        { instanceData: first, isKeyedByInstance: true }
      );
      await settle();
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: typed for the first');
      });

      rendered.length = 0;
      act(() => {
        setInstanceData(second);
      });
      await settle();

      const secondRenders = rendered.filter((render) => render.instanceId === 'instance_2');
      expect(secondRenders.length).toBeGreaterThan(0);
      for (const render of secondRenders) {
        expect(render.displayContent, 'no render of the second instance shows the first one’s edit').not.toContain(
          'first'
        );
        expect(render.hasChanges).toBe(false);
      }

      expect(result.current.mode).toBe('edit');
      expect(result.current.displayContent).toBe(SYNC_STREAMS_TEMPLATE);
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.hasChanges).toBe(false);
    });

    it('opens an instance with nothing deployed on the template when switching back to it', async () => {
      const first = createInstance({ instanceId: 'instance_1' });
      const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed(), draft: persistedDraft() });
      const { result, setInstanceData } = await renderEditor(first);

      act(() => {
        setInstanceData(second);
      });
      await settle();
      act(() => {
        result.current.setMode('edit');
      });
      expect(result.current.displayContent).toBe(PERSISTED);

      act(() => {
        setInstanceData(first);
      });
      await settle();

      expect(result.current.mode).toBe('edit');
      expect(result.current.displayContent, 'the first instance’s cached data must still be seeded').toBe(
        SYNC_STREAMS_TEMPLATE
      );
    });

    it('leaves the current instance’s edits alone when a discard for the previous one finishes late', async () => {
      const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed(), draft: persistedDraft() });
      const second = createInstance({ instanceId: 'instance_2', syncConfig: deployed('streams: second') });
      const { result, setInstanceData } = await renderEditor(first);
      // Held the way a deployment holds it while it runs, then discarded once it succeeds.
      const discardFirstDraft = result.current.discardDraft;

      act(() => {
        setInstanceData(second);
      });
      await settle();
      act(() => {
        result.current.setMode('edit');
        result.current.saveDraft('streams: typed for the second');
      });

      await act(async () => {
        await discardFirstDraft();
      });
      await waitForTypingToPause();
      await settle();

      expect(first.storedDraft, 'the first instance’s draft is discarded').toBeNull();
      expect(second.storedDraft?.content, 'the second instance’s pending edit still saves').toBe(
        'streams: typed for the second'
      );
      expect(result.current.mode).toBe('edit');
      expect(result.current.displayContent).toBe('streams: typed for the second');
    });

    it('opens each instance on its own deployed config when switching back', async () => {
      const first = createInstance({ instanceId: 'instance_1', syncConfig: deployed() });
      const second = createInstance({ instanceId: 'instance_2' });
      const { result, setInstanceData } = await renderEditor(first);

      act(() => {
        setInstanceData(second);
      });
      await settle();
      expect(result.current.mode).toBe('edit');

      act(() => {
        setInstanceData(first);
      });
      await settle();

      expect(result.current.mode).toBe('view');
      expect(result.current.displayContent).toBe(DEPLOYED);
    });
  });

  describe('sources and comparison', () => {
    it('labels the deployed source with its version and health from diagnostics', async () => {
      const instanceData = createInstance({
        syncConfig: deployed(),
        diagnostics: buildServiceDiagnostics({ active: buildSyncConfigDiagnostics({ versionLabel: '6' }) })
      });

      const { result } = await renderEditor(instanceData);

      expect(result.current.versionLabel).toBe('Deployed Sync Streams version 6 (ca77)');
      expect(result.current.selectedSource?.metadata).toMatchObject({
        type: 'deployed',
        version: '6',
        versionHash: 'ca77',
        status: SyncConfigState.ACTIVE
      });
    });

    it('compares the deployed config with the draft, naming the draft by its own format', async () => {
      const instanceData = createInstance({ syncConfig: deployed(), draft: persistedDraft(SYNC_RULES) });
      const { result } = await renderEditor(instanceData);

      act(() => {
        result.current.setMode('diff');
      });

      const { original, modified } = result.current.diffComparison;
      expect(result.current.sources.byId[original]).toMatchObject({ type: 'deployed', content: DEPLOYED });
      expect(result.current.sources.byId[modified]).toMatchObject({
        type: 'draft',
        label: 'Draft Sync Rules',
        content: SYNC_RULES
      });
      expect(result.current.sources.sources.map((source) => source.type)).toEqual(['draft', 'deployed']);
    });

    it('reports when the draft was saved and when the deployed config finished deploying', async () => {
      const savedAt = new Date('2026-03-19T08:00:00.000Z');
      const deployedAt = new Date('2026-03-18T08:00:00.000Z');
      const instanceData = createInstance({
        syncConfig: deployed(DEPLOYED, deployedAt),
        draft: persistedDraft(PERSISTED, savedAt)
      });

      const { result } = await renderEditor(instanceData);

      expect(result.current.lastSavedAt).toEqual(savedAt);
      expect(result.current.lastDeployedAt).toEqual(deployedAt);
    });

    it('has no finished deployment to report while one is in progress', async () => {
      const instanceData = createInstance({
        syncConfig: {
          active: { content: DEPLOYED, deployedAt: new Date('2026-03-18T08:00:00.000Z') },
          deploying: { content: PERSISTED }
        }
      });

      const { result } = await renderEditor(instanceData);

      expect(result.current.lastDeployedAt).toBeNull();
    });
  });
});
