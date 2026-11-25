import { screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { renderApp } from '../lib/render-app';
import { onCurrentSyncConfig, onDiagnostics, server, serviceData, supportedDiagnostics } from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const arrangeService = () =>
  server.use(
    onDiagnostics(() => serviceData(supportedDiagnostics())),
    onCurrentSyncConfig(() => serviceData({ current: { content: 'streams: {}' }, next: null }))
  );

/** The connector, as the code viewer shows it. */
const connectorFile = () =>
  [...document.querySelectorAll('textarea')].map((file) => (file as HTMLTextAreaElement).value).join('\n');

describe('Write Endpoint', () => {
  it('starts with no Write Backend selected, since the Service does not report client auth', async () => {
    arrangeService();

    renderApp('/instance/write-endpoint');

    expect(await screen.findByRole('radiogroup', { name: 'Write Backend' })).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
    expect(screen.getAllByText('Choose a Write Backend above.')).toHaveLength(2);
  });

  it('shows the reference connector filled with the public client URL', async () => {
    arrangeService();

    const { user } = renderApp('/instance/write-endpoint', { clientUrl: 'https://sync.customer.example' });

    await user.click(await screen.findByRole('radio', { name: /^Reference Implementation/ }));
    await user.click(screen.getByRole('combobox', { name: 'App Language' }));
    await user.click(screen.getByRole('option', { name: 'TypeScript' }));

    await waitFor(() => expect(connectorFile()).toContain('https://sync.customer.example'));
    expect(connectorFile()).not.toContain('[Your PowerSync instance URL or self-hosted endpoint]');
  });

  it('offers a prompt to copy for an existing API', async () => {
    arrangeService();

    const { user } = renderApp('/instance/write-endpoint');

    await user.click(await screen.findByRole('radio', { name: /^Existing API/ }));

    expect(screen.getByRole('button', { name: 'Copy Prompt' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'App Language' })).not.toBeInTheDocument();
  });

  it('says when no public client URL is configured', async () => {
    arrangeService();

    renderApp('/instance/write-endpoint', { clientUrl: '' });

    expect(await screen.findByText('No Client URL Configured')).toBeInTheDocument();
  });
});
