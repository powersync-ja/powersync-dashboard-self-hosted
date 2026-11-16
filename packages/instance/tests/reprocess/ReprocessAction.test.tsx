import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDiagnosticsQuery } from '../../src/diagnostics/diagnostics-query';
import { ReprocessAction } from '../../src/reprocess/ReprocessAction';
import { useSyncConfigQuery } from '../../src/sync-config/data/sync-config-query';
import { buildServiceDiagnostics, createInMemoryInstanceData } from '../../src/testing';
import type { InMemoryInstanceDataOptions } from '../../src/testing/InMemoryInstanceData';
import { renderWithInstanceData } from '../lib/render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const reprocessButton = () => screen.getByRole('button', { name: /^Reprocess/ });

const DEPLOYED = 'streams: deployed';

/** What the Health page around the action reads: diagnostics and the deployed sync config. */
function DeployingSyncConfig() {
  useDiagnosticsQuery();
  const { data } = useSyncConfigQuery();
  return <output aria-label="Deploying sync config">{data?.deploying?.content ?? 'Nothing deploying'}</output>;
}

// Without notifications, as against the Service, only the action's own reads show what it changed.
describe.each([{ notifications: true }, { notifications: false }])(
  'ReprocessAction (sync config notifications: $notifications)',
  ({ notifications }) => {
    const createInstance = (options: InMemoryInstanceDataOptions = {}) =>
      createInMemoryInstanceData({ notifications, ...options });

    beforeEach(() => {
      toast.success.mockClear();
      toast.error.mockClear();
    });

    it('explains that Reprocess rebuilds sync buckets from the source database and clients re-sync', () => {
      renderWithInstanceData(<ReprocessAction />, { instanceData: createInstance() });

      expect(screen.getByText(/rebuilds the sync buckets from the source database/i)).toBeInTheDocument();
      expect(screen.getByText(/clients re-sync/i)).toBeInTheDocument();
      expect(screen.getByText(/deploying a Sync Streams change/)).toBeInTheDocument();
    });

    it('names Sync Rules for an instance that uses them', async () => {
      renderWithInstanceData(<ReprocessAction />, {
        instanceData: createInstance({
          syncConfig: {
            active: { content: 'bucket_definitions:\n  global:\n    data:\n      - SELECT * FROM lists\n' }
          }
        })
      });

      expect(await screen.findByText(/deploying a Sync Rules change/)).toBeInTheDocument();
    });

    it('reprocesses only after a second click confirms it', async () => {
      const user = userEvent.setup();
      const instanceData = createInstance();
      renderWithInstanceData(<ReprocessAction />, { instanceData });

      await user.click(reprocessButton());

      expect(await screen.findAllByText('Click again to confirm reprocessing')).not.toHaveLength(0);
      expect(instanceData.reprocessCount).toBe(0);

      await user.click(reprocessButton());

      await waitFor(() => expect(instanceData.reprocessCount).toBe(1));
    });

    it('requires fresh confirmation after switching instances', async () => {
      const user = userEvent.setup();
      const first = createInstance({ instanceId: 'instance_1' });
      const second = createInstance({ instanceId: 'instance_2' });
      const rendered = renderWithInstanceData(<ReprocessAction />, { instanceData: first });

      await user.click(reprocessButton());

      rendered.setInstanceData(second);

      await user.click(reprocessButton());

      expect(first.reprocessCount).toBe(0);
      expect(second.reprocessCount, 'the first click on the new instance only arms confirmation').toBe(0);

      await user.click(reprocessButton());

      await waitFor(() => expect(second.reprocessCount).toBe(1));
      expect(first.reprocessCount).toBe(0);
    });

    it('holds the action while the request is pending, then confirms it started', async () => {
      const user = userEvent.setup();
      const instanceData = createInstance();
      const release = instanceData.holdReprocess();
      renderWithInstanceData(<ReprocessAction />, { instanceData });

      await user.click(reprocessButton());
      await user.click(reprocessButton());

      await waitFor(() => expect(reprocessButton()).toBeDisabled());
      expect(toast.success).not.toHaveBeenCalled();

      await act(release);

      await waitFor(() => expect(reprocessButton()).toBeEnabled());
      expect(toast.success).toHaveBeenCalledWith('Reprocess started', {
        description: 'Clients re-sync once the sync buckets are rebuilt.'
      });
      expect(toast.error).not.toHaveBeenCalled();
      expect(instanceData.trackedEvents).toEqual([{ name: 'reprocess' }]);
    });

    it('still holds the action after leaving and coming back while the request is pending', async () => {
      const user = userEvent.setup();
      const instanceData = createInstance();
      const release = instanceData.holdReprocess();
      const firstVisit = renderWithInstanceData(<ReprocessAction />, { instanceData });
      await user.click(reprocessButton());
      await user.click(reprocessButton());
      await waitFor(() => expect(reprocessButton()).toBeDisabled());

      firstVisit.unmount();
      renderWithInstanceData(<ReprocessAction />, { instanceData, queryClient: firstVisit.queryClient });

      expect(reprocessButton(), 'the reprocess started on the first visit is still pending').toBeDisabled();

      await act(release);

      await waitFor(() => expect(reprocessButton()).toBeEnabled());
      expect(instanceData.reprocessCount).toBe(1);
    });

    it('reports why a reprocess was not accepted', async () => {
      const user = userEvent.setup();
      const instanceData = createInstance();
      instanceData.failNextReprocess(new Error('A sync config is still deploying'));
      renderWithInstanceData(<ReprocessAction />, { instanceData });

      await user.click(reprocessButton());
      await user.click(reprocessButton());

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith('Reprocess failed', {
          description: 'A sync config is still deploying'
        })
      );
      expect(toast.success).not.toHaveBeenCalled();
      expect(reprocessButton()).toBeEnabled();
    });

    it('reads diagnostics and the deployed sync config again once a reprocess is accepted', async () => {
      const user = userEvent.setup();
      const instanceData = createInstance({
        diagnostics: buildServiceDiagnostics(),
        syncConfig: { active: { content: DEPLOYED } }
      });
      renderWithInstanceData(
        <>
          <ReprocessAction />
          <DeployingSyncConfig />
        </>,
        { instanceData }
      );
      await waitFor(() => expect(instanceData.diagnosticsRequestCount).toBe(1));
      expect(screen.getByRole('status', { name: 'Deploying sync config' })).toHaveTextContent('Nothing deploying');

      await user.click(reprocessButton());
      await user.click(reprocessButton());

      await waitFor(() => expect(toast.success).toHaveBeenCalled());
      await waitFor(() =>
        expect(screen.getByRole('status', { name: 'Deploying sync config' })).toHaveTextContent(DEPLOYED)
      );
      expect(instanceData.diagnosticsRequestCount).toBe(2);
    });

    it.each([
      {
        capability: 'unavailable',
        reprocess: { status: 'unavailable', reason: 'You do not have permission to reprocess this instance.' },
        reason: 'You do not have permission to reprocess this instance.'
      },
      {
        capability: 'unknown',
        reprocess: { status: 'unknown', reason: 'Your permissions for this instance could not be loaded.' },
        reason: 'Your permissions for this instance could not be loaded.'
      }
    ] as const)(
      'disables the action and says why while the capability is $capability',
      async ({ reprocess, reason }) => {
        const user = userEvent.setup();
        const instanceData = createInstance({ capabilities: { reprocess } });
        renderWithInstanceData(<ReprocessAction />, { instanceData });

        expect(reprocessButton()).toBeDisabled();

        await user.hover(reprocessButton().parentElement!);

        expect(await screen.findAllByText(reason)).not.toHaveLength(0);
        expect(instanceData.reprocessCount).toBe(0);
      }
    );

    it('holds the action without an explanation while the capability is still loading', () => {
      const instanceData = createInstance({ capabilities: { reprocess: { status: 'unknown' } } });
      renderWithInstanceData(<ReprocessAction />, { instanceData });

      expect(reprocessButton()).toBeDisabled();
      expect(reprocessButton().parentElement).not.toHaveAttribute('tabindex');
    });

    it('keeps a reprocess started for one instance off the instance shown after switching', async () => {
      const user = userEvent.setup();
      const first = createInstance({ instanceId: 'instance_1' });
      const second = createInstance({ instanceId: 'instance_2' });
      const release = first.holdReprocess();
      const rendered = renderWithInstanceData(<ReprocessAction />, { instanceData: first });

      await user.click(reprocessButton());
      await user.click(reprocessButton());
      await waitFor(() => expect(reprocessButton()).toBeDisabled());

      rendered.setInstanceData(second);

      expect(reprocessButton(), 'the instance shown now is not reprocessing').toBeEnabled();

      await act(release);

      expect(first.reprocessCount).toBe(1);
      expect(second.reprocessCount).toBe(0);
      expect(toast.success, 'no message about another instance').not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });
  }
);
