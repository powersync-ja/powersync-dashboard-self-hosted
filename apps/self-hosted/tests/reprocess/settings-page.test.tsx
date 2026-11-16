import { screen, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../lib/render-app';
import {
  noActiveSyncConfig,
  onCurrentSyncConfig,
  onDiagnostics,
  onReprocess,
  server,
  serviceData,
  serviceError,
  supportedDiagnostics
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

/** The card with this title. */
const card = (title: string) => {
  const element = screen
    .getByText(title, { selector: '[data-slot=card-title]' })
    .closest<HTMLElement>('[data-slot=card]');
  if (!element) {
    throw new Error(`No card titled ${title}`);
  }
  return element;
};

describe('Settings', () => {
  it('holds one Maintenance card with Reprocess, which reports the Service accepting it', async () => {
    const reprocess = vi.fn(() => serviceData({ connections: [{ tag: 'default', slot_name: 'slot_2' }] }));
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics({}, { mode: 'config' }))),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onReprocess(reprocess)
    );
    const { user } = renderApp('/instance/settings');

    await screen.findByText('Maintenance');
    expect(screen.getAllByText(/Maintenance/, { selector: '[data-slot=card-title]' })).toHaveLength(1);
    expect(screen.queryByText(/Compact/)).not.toBeInTheDocument();

    const maintenanceCard = card('Maintenance');
    // A second click confirms.
    await user.click(within(maintenanceCard).getByRole('button', { name: /^Reprocess/ }));
    expect(reprocess, 'the first click only asks to confirm').not.toHaveBeenCalled();
    await user.click(within(maintenanceCard).getByRole('button', { name: /^Reprocess/ }));

    expect(await screen.findByText('Reprocess started')).toBeInTheDocument();
    expect(reprocess).toHaveBeenCalledTimes(1);
  });

  it('shows the Service’s reason when it refuses to reprocess', async () => {
    server.use(
      onDiagnostics(() => serviceData(supportedDiagnostics())),
      onCurrentSyncConfig(() => noActiveSyncConfig()),
      onReprocess(() => serviceError(409, 'PSYNC_S4106', 'Busy processing sync config - cannot reprocess'))
    );
    const { user } = renderApp('/instance/settings');

    await user.click(await screen.findByRole('button', { name: /^Reprocess/ }));
    await user.click(screen.getByRole('button', { name: /^Reprocess/ }));

    expect(await screen.findByText('Reprocess failed')).toBeInTheDocument();
    expect(screen.getByText('Busy processing sync config - cannot reprocess')).toBeInTheDocument();
  });
});
