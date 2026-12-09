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

/** The uploader, as the code viewer shows it. */
const uploaderFile = () =>
  [...document.querySelectorAll('textarea')].map((file) => (file as HTMLTextAreaElement).value).join('\n');

describe('Write Setup', () => {
  it('starts with no Write Backend selected, since the Service does not report client auth', async () => {
    arrangeService();

    renderApp('/instance/write-setup');

    expect(await screen.findByRole('radiogroup', { name: 'Backend' })).toBeInTheDocument();
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
    expect(screen.queryByRole('link', { name: /Learn more/ }), 'no steps until a backend is picked').toBeNull();
  });

  it('shows the reference uploader filled with the public client URL', async () => {
    arrangeService();

    const { user } = renderApp('/instance/write-setup', { clientUrl: 'https://sync.customer.example' });

    await user.click(await screen.findByRole('radio', { name: /^Reference Implementation/ }));
    await user.click(screen.getByRole('combobox', { name: /Select Your App Language/i }));
    await user.click(screen.getByRole('option', { name: 'TypeScript' }));

    await waitFor(() => expect(uploaderFile()).toContain('https://sync.customer.example'));
    expect(uploaderFile()).not.toContain('[Your PowerSync instance URL or self-hosted endpoint]');
  });

  it('offers a prompt to copy for an existing API', async () => {
    arrangeService();

    const { user } = renderApp('/instance/write-setup');

    await user.click(await screen.findByRole('radio', { name: /^Existing API/ }));

    expect(screen.getByRole('button', { name: 'Copy Prompt' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Select Your App Language/i })).not.toBeInTheDocument();
  });

  it('says when no public client URL is configured', async () => {
    arrangeService();

    renderApp('/instance/write-setup', { clientUrl: '' });

    expect(await screen.findByText('No Instance URL Configured')).toBeInTheDocument();
  });
});
