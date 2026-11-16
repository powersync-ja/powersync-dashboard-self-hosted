import { screen, waitFor, within } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getClientSdkLanguageConfig, isClientSdkLanguage } from '@powersync-dashboard/instance';
import { renderApp } from '../lib/render-app';
import {
  onCurrentSyncConfig,
  onDiagnostics,
  onSchema,
  server,
  serviceData,
  supportedDiagnostics
} from '../lib/service-mocks';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

beforeEach(() => {
  // Radix Select scrolls to and captures the pointer on its items, which jsdom doesn't implement.
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn();
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

const arrangeService = () =>
  server.use(
    onDiagnostics(() => serviceData(supportedDiagnostics())),
    onCurrentSyncConfig(() =>
      serviceData({
        current: { content: 'config:\n  edition: 3\nstreams:\n  todos:\n    query: SELECT * FROM todos\n' },
        next: null
      })
    ),
    onSchema(() =>
      serviceData({
        connections: [
          {
            tag: 'default',
            schemas: [
              {
                name: 'public',
                tables: [
                  {
                    name: 'todos',
                    columns: [
                      { name: 'id', type: 'uuid', internal_type: 'uuid', sqlite_type: 'text' },
                      { name: 'description', type: 'text', internal_type: 'text', sqlite_type: 'text' }
                    ]
                  }
                ]
              }
            ]
          }
        ],
        defaultConnectionTag: 'default',
        defaultSchema: 'public'
      })
    )
  );

/** The generated files, as the code viewers show them. */
const generatedFiles = () =>
  [...document.querySelectorAll('textarea')].map((file) => (file as HTMLTextAreaElement).value).join('\n');

describe('Client SDK Setup', () => {
  it('generates the schema from the Service and a connector filled with the public client URL', async () => {
    arrangeService();

    const { user } = renderApp('/instance/client-sdk-setup', { clientUrl: 'https://sync.customer.example' });

    await waitFor(() => expect(generatedFiles()).toContain('todos'));
    await user.click(await screen.findByRole('tab', { name: 'PowerSyncConnector.ts' }));
    await waitFor(() => expect(generatedFiles()).toContain('https://sync.customer.example'));
    expect(generatedFiles()).not.toContain('[Your PowerSync instance URL or self-hosted endpoint]');
  });

  it('offers the Supabase connector, switched off', async () => {
    arrangeService();

    renderApp('/instance/client-sdk-setup');

    const toggle = await screen.findByRole('checkbox', { name: /Supabase/i });
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();
  });

  it('keeps the chosen SDK in the URL, so the Docs button follows it', async () => {
    arrangeService();
    const { user, router } = renderApp('/instance/client-sdk-setup');

    await user.click(await screen.findByRole('combobox', { name: /select your app language/i }));
    await user.click(screen.getByRole('option', { name: 'Dart' }));

    await waitFor(() => expect(router.state.location.search).toHaveProperty('language'));
    const { language } = router.state.location.search;
    if (!isClientSdkLanguage(language)) {
      throw new Error(`Expected an SDK in the URL, got ${String(language)}`);
    }
    expect(getClientSdkLanguageConfig(language).label).toBe('Dart');
    const header = screen.getByRole('heading', { level: 1 }).parentElement!.parentElement!;
    expect(within(header).getByRole('link', { name: /Docs/ })).toHaveAttribute(
      'href',
      getClientSdkLanguageConfig(language).docsUrl
    );
  });

  it('says when no public client URL is configured', async () => {
    arrangeService();

    renderApp('/instance/client-sdk-setup', { clientUrl: '' });

    expect(await screen.findByText('No Client URL Configured')).toBeInTheDocument();
  });
});
