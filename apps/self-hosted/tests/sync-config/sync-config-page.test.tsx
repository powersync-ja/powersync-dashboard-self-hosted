import { buildSyncConfigDiagnostics } from '@powersync-dashboard/instance/testing';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { exportStorageKey } from '~/components/sync-config/useSyncConfigExport';
import { draftStorageKey } from '~/service/browser-draft-store';
import { UNKNOWN_MANAGEMENT_DEPLOY_REASON } from '~/service/service-capabilities';
import { SELF_HOSTED_INSTANCE_ID } from '~/service/service-instance-data';
import { MemoryStorage } from '../lib/memory-storage';
import { renderApp } from '../lib/render-app';
import {
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDeploy,
  onDiagnostics,
  onSchema,
  onValidate,
  server,
  serviceData,
  serviceError,
  supportedDiagnostics
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const ACTIVE = 'streams:\n  lists:\n    query: SELECT * FROM lists\n';
const EDITED = 'streams:\n  todos:\n    query: SELECT * FROM todos\n';
const DRAFT_KEY = draftStorageKey(SELF_HOSTED_INSTANCE_ID);

interface ServiceOptions {
  mode?: 'api' | 'config' | null;
  /** The active config, or nothing deployed */
  active?: string | null;
  deploying?: string;
}

const arrangeService = ({ mode = 'api', active = ACTIVE, deploying }: ServiceOptions = {}) =>
  server.use(
    onDiagnostics(() =>
      serviceData(
        supportedDiagnostics(
          {
            active_sync_rules: active ? { ...buildSyncConfigDiagnostics(), content: active } : undefined,
            deploying_sync_rules: deploying ? { ...buildSyncConfigDiagnostics(), content: deploying } : undefined
          },
          { mode }
        )
      )
    ),
    onCurrentSyncConfig(() =>
      active
        ? serviceData({ current: { content: active }, next: deploying ? { content: deploying } : null })
        : noActiveSyncConfig()
    ),
    onSchema(() => serviceData({ connections: [], defaultSchema: 'public' })),
    onValidate(() => serviceData({ connections: [], errors: [] }))
  );

const editor = () => screen.getByRole('textbox', { name: 'Sync Config YAML' });

/** Opens the editor once it has loaded and types `content`, as a person replacing the YAML would. */
const editTo = async (user: ReturnType<typeof renderApp>['user'], content: string) => {
  await screen.findByRole('textbox', { name: 'Sync Config YAML' });
  if (editor().hasAttribute('readonly')) {
    const editButton = screen.getByRole('button', { name: /^Edit/ });
    await waitFor(() => expect(editButton).toBeEnabled());
    await user.click(editButton);
  }
  await waitFor(() => expect(editor()).not.toHaveAttribute('readonly'));
  fireEvent.change(editor(), { target: { value: content } });
};

/** jsdom's Blob has no `text()`. */
const readBlob = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });

const storedDraftShape = z.object({ content: z.string() });

const storedDraft = (storage: Storage) => {
  const value = storage.getItem(DRAFT_KEY);
  return value === null ? null : storedDraftShape.parse(JSON.parse(value)).content;
};

describe('Sync Config page', () => {
  it('shows the empty state before the first deployment, with a template to start from', async () => {
    arrangeService({ active: null });

    renderApp('/instance/sync-streams');

    expect(await screen.findByText('No Sync Streams Deployed Yet')).toBeInTheDocument();
    await waitFor(() => expect((editor() as HTMLTextAreaElement).value).toContain('streams:'));
  });

  it('shows no empty state once something is deployed', async () => {
    arrangeService();

    renderApp('/instance/sync-streams');

    await waitFor(() => expect(editor()).toHaveValue(ACTIVE));
    expect(screen.queryByText('No Sync Streams Deployed Yet')).not.toBeInTheDocument();
  });

  it('says when the deployed config can’t be read, rather than that nothing is deployed', async () => {
    arrangeService();
    server.use(onCurrentSyncConfig(() => serviceError(500, 'PSYNC_S2001', 'Storage unavailable')));

    renderApp('/instance/sync-streams');

    expect(await screen.findByText('Unable to Load Sync Streams')).toBeInTheDocument();
    expect(screen.getByText('Storage unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No Sync Streams Deployed Yet')).not.toBeInTheDocument();
  });

  it('shows the active config', async () => {
    arrangeService();

    renderApp('/instance/sync-streams');

    await waitFor(() => expect(editor()).toHaveValue(ACTIVE));
  });

  it('shows a deployment the Service is still processing', async () => {
    arrangeService({ deploying: EDITED });

    renderApp('/instance/sync-streams');

    expect(await screen.findByText('Deploying Sync Streams')).toBeInTheDocument();
  });

  it('shows a first deployment still processing, before anything is active', async () => {
    arrangeService({ active: null, deploying: EDITED });

    renderApp('/instance/sync-streams');

    expect(await screen.findByText('Deploying Sync Streams')).toBeInTheDocument();
  });

  describe('API-managed Sync Config', () => {
    it('deploys a draft through the Service and clears it once accepted', async () => {
      arrangeService({ active: null });
      const deployed = vi.fn(async ({ request }: { request: Request }) => {
        deployed.bodies.push(await request.json());
        return serviceData({ slot_name: 'slot_2' });
      }) as ReturnType<typeof vi.fn> & { bodies: unknown[] };
      deployed.bodies = [];
      server.use(onDeploy(deployed));
      const { user, storage } = renderApp('/instance/sync-streams');

      await editTo(user, EDITED);
      await user.click(screen.getByRole('button', { name: 'Deploy' }));

      await waitFor(() => expect(deployed.bodies).toEqual([{ content: EDITED }]));
      await waitFor(() => expect(storedDraft(storage)).toBeNull());
      expect(screen.queryByText('Config-Managed Sync Config')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Copy YAML' })).not.toBeInTheDocument();
    });

    it('keeps the draft when the Service refuses the deployment', async () => {
      arrangeService();
      server.use(onDeploy(() => serviceError(422, 'PSYNC_R0001', 'Sync config parsing failed', 'Unexpected token')));
      const { user, storage } = renderApp('/instance/sync-streams');

      await editTo(user, EDITED);
      await user.click(screen.getByRole('button', { name: 'Deploy' }));

      expect(await screen.findByText('Deployment failed')).toBeInTheDocument();
      expect(screen.getByText(/Sync config parsing failed: Unexpected token/)).toBeInTheDocument();
      expect(storedDraft(storage)).toBe(EDITED);
    });
  });

  describe('Config-managed Sync Config', () => {
    it('explains how to apply a draft and offers Copy YAML in place of Deploy', async () => {
      arrangeService({ mode: 'config' });
      const deploy = vi.fn(() => serviceData({}));
      server.use(onDeploy(deploy));
      const { user } = renderApp('/instance/sync-streams');

      expect(
        await screen.findByText(
          'Your Sync Streams are defined in your PowerSync Service configuration (config-managed).'
        )
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'How to Deploy From the Dashboard' }));
      expect(screen.getByText(/accepts Sync Config deployments through its API/).textContent).toMatch(
        /To deploy your Sync Streams from this page instead, remove your Sync Config from your Service configuration/
      );
      await editTo(user, EDITED);

      expect(screen.getByRole('button', { name: 'Validate' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Copy YAML' })).toBeEnabled();
      expect(screen.queryByRole('button', { name: 'Deploy' })).not.toBeInTheDocument();
      expect(deploy).not.toHaveBeenCalled();
    });

    it('offers Copy YAML only while editing, and copies the draft', async () => {
      arrangeService({ mode: 'config' });
      const { user } = renderApp('/instance/sync-streams');

      await waitFor(() => expect(editor()).toHaveValue(ACTIVE));
      expect(screen.queryByRole('button', { name: 'Copy YAML' })).not.toBeInTheDocument();
      await editTo(user, EDITED);
      await user.click(screen.getByRole('button', { name: 'Copy YAML' }));

      await waitFor(async () => expect(await navigator.clipboard.readText()).toBe(EDITED));
    });

    it('downloads the draft as YAML for the Service configuration', async () => {
      arrangeService({ mode: 'config' });
      const createObjectURL = vi.fn((_blob: Blob) => 'blob:sync-config');
      Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
      const downloads: string[] = [];
      const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement
      ) {
        downloads.push(this.download);
      });
      const { user } = renderApp('/instance/sync-streams');

      await editTo(user, EDITED);
      await user.click(screen.getByRole('button', { name: 'More Export Options' }));
      await user.click(await screen.findByRole('menuitem', { name: /Download YAML/ }));

      await waitFor(() => expect(click).toHaveBeenCalled());
      await expect(readBlob(createObjectURL.mock.calls[0]![0])).resolves.toBe(EDITED);
      expect(downloads).toEqual(['sync-config.yaml']);
      click.mockRestore();
    });

    it('keeps an exported draft until the Service runs it, then clears it', async () => {
      arrangeService({ mode: 'config' });
      const { user, storage, queryClient } = renderApp('/instance/sync-streams');
      await editTo(user, EDITED);

      await user.click(screen.getByRole('button', { name: 'Copy YAML' }));

      expect(await screen.findByText(/Draft exported/)).toBeInTheDocument();
      expect(screen.getByText(/This draft clears when the Service runs it/)).toBeInTheDocument();
      expect(storedDraft(storage), 'an export is not yet applied').toBe(EDITED);

      // The person pastes it into the Service configuration and restarts the Service.
      arrangeService({ mode: 'config', active: EDITED.replace(/\n/g, '\r\n') });
      await queryClient.invalidateQueries();

      await waitFor(() => expect(storedDraft(storage)).toBeNull());
      expect(await screen.findByText('Draft cleared')).toBeInTheDocument();
      expect(screen.queryByText(/Draft exported/)).not.toBeInTheDocument();
      await waitFor(() =>
        expect(storage.getItem(exportStorageKey(SELF_HOSTED_INSTANCE_ID)), 'the export goes with the draft').toBeNull()
      );
    });

    it('keeps the export record while the draft is still being read', async () => {
      arrangeService({ mode: 'config' });
      const storage = new MemoryStorage();
      storage.setItem(DRAFT_KEY, JSON.stringify({ content: EDITED }));
      storage.setItem(
        exportStorageKey(SELF_HOSTED_INSTANCE_ID),
        JSON.stringify({ content: EDITED, exportedAt: new Date().toISOString() })
      );

      renderApp('/instance/sync-streams', { storage });

      expect(await screen.findByText(/Draft exported/)).toBeInTheDocument();
      expect(storage.getItem(exportStorageKey(SELF_HOSTED_INSTANCE_ID))).not.toBeNull();
    });

    it('no longer calls the draft exported once it is edited again', async () => {
      arrangeService({ mode: 'config' });
      const { user, storage } = renderApp('/instance/sync-streams');
      await editTo(user, EDITED);
      await user.click(screen.getByRole('button', { name: 'Copy YAML' }));
      expect(await screen.findByText(/Draft exported/)).toBeInTheDocument();

      fireEvent.change(editor(), { target: { value: `${EDITED}# more\n` } });

      await waitFor(() => expect(storedDraft(storage)).toBe(`${EDITED}# more\n`));
      expect(screen.queryByText(/Draft exported/)).not.toBeInTheDocument();
      expect(screen.getByText(/Draft changes to your Sync Streams in the editor below/)).toBeInTheDocument();
    });
  });

  it('disables Deploy, explaining why, when the Service doesn’t report how Sync Config is managed', async () => {
    arrangeService({ mode: null });
    const { user } = renderApp('/instance/sync-streams');

    expect(await screen.findByText('Deploy Unavailable')).toBeInTheDocument();
    await editTo(user, EDITED);

    const deployButton = screen.getByRole('button', { name: 'Deploy' });
    expect(deployButton).toBeDisabled();
    await user.hover(deployButton.parentElement!);
    expect((await screen.findAllByText(UNKNOWN_MANAGEMENT_DEPLOY_REASON)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Copy YAML' })).toBeEnabled();
  });

  it('keeps the draft in this browser across a reload', async () => {
    arrangeService();
    const storage = new MemoryStorage();
    const first = renderApp('/instance/sync-streams', { storage });
    await editTo(first.user, EDITED);
    await waitFor(() => expect(storedDraft(storage)).toBe(EDITED));
    first.unmount();

    const { user } = renderApp('/instance/sync-streams', { storage });

    await user.click(await screen.findByRole('button', { name: 'Edit Draft' }));
    await waitFor(() => expect(editor()).toHaveValue(EDITED));
  });

  it('keeps the draft when moving to another page and back', async () => {
    arrangeService();
    const { user, storage } = renderApp('/instance/sync-streams');
    await editTo(user, EDITED);

    await user.click(screen.getByRole('link', { name: 'Health' }));
    await screen.findByText('Issues', { selector: '[data-slot=card-title]' });
    await user.click(screen.getByRole('link', { name: 'Sync Streams' }));

    expect(await screen.findByRole('button', { name: 'Edit Draft' })).toBeInTheDocument();
    expect(storedDraft(storage)).toBe(EDITED);
  });
});
