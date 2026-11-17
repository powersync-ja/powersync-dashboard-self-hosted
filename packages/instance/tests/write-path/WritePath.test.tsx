import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInMemoryInstanceData } from '../../src/testing';
import { useInstanceData } from '../../src/instance-data/InstanceDataProvider';
import { useWritePathSelection } from '../../src/write-path/useWritePathSelection';
import { WriteBackendSelector } from '../../src/write-path/WriteBackendSelector';
import { type WritePathPrompt, WritePathSteps } from '../../src/write-path/WritePathSteps';
import { renderWithInstanceData } from '../lib/render';

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  // Monaco doesn't run under jsdom; the file's name and text are what the person copies.
  MonacoCodeViewer: ({ code, filename }: { code: string; filename: string }) => (
    <pre data-testid={`file-${filename}`}>{code}</pre>
  )
}));

const CLIENT_URL = 'https://client.example.com';
const PLACEHOLDER = '[Your PowerSync instance URL or self-hosted endpoint]';

/** Composes the feature the way an app's Write API page does. */
function WritePathHarness({ onPrompt }: { onPrompt?: (prompt: WritePathPrompt) => void }) {
  const { connectionUrls } = useInstanceData();
  const { writeBackend, language, selectWriteBackend, selectLanguage } = useWritePathSelection();
  return (
    <>
      <WriteBackendSelector writeBackend={writeBackend} onWriteBackendChange={selectWriteBackend} />
      <WritePathSteps
        writeBackend={writeBackend}
        language={language}
        onLanguageChange={selectLanguage}
        clientUrl={connectionUrls.client}
        renderPrompt={(prompt) => {
          onPrompt?.(prompt);
          return <div data-testid={`prompt-${prompt.id}`}>{prompt.description}</div>;
        }}
      />
    </>
  );
}

const instance = (overrides: Parameters<typeof createInMemoryInstanceData>[0] = {}) =>
  createInMemoryInstanceData({ connectionUrls: { client: CLIENT_URL }, ...overrides });

const backendRadio = (name: string) => screen.getByRole('radio', { name: new RegExp(name, 'i') });
const supabaseChoice = () =>
  within(screen.getByRole('radiogroup', { name: 'Write Backend' })).getByRole('radio', {
    name: /^Supabase Your database/
  });
const languageSelect = () => screen.getByRole('combobox', { name: 'App Language' });
const step = (title: string) => screen.getByText(title).closest('[data-slot=card]') as HTMLElement;

const chooseLanguage = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
  await user.click(languageSelect());
  await user.click(screen.getByRole('option', { name: label }));
};

describe('Write Path guide', () => {
  beforeEach(() => {
    // Radix Select scrolls to and captures the pointer on its items, which jsdom doesn't implement.
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.HTMLElement.prototype.hasPointerCapture = vi.fn();
    window.HTMLElement.prototype.releasePointerCapture = vi.fn();
  });

  it('asks for a Write Backend before showing either step', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    expect(within(step('Build Your Backend')).getByText('Choose a Write Backend above.')).toBeInTheDocument();
    expect(within(step('Connect Your Client')).getByText('Choose a Write Backend above.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'App Language' }), 'no connector to pick a language for').toBeNull();
  });

  it('offers four choices, with Supabase’s routes hidden until Supabase is picked', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    const choices = within(screen.getByRole('radiogroup', { name: 'Write Backend' })).getAllByRole('radio');
    expect(choices).toHaveLength(4);
    expect(screen.queryByRole('radiogroup', { name: 'Supabase Route' })).toBeNull();
  });

  it('starts an instance that uses Supabase auth on Supabase PostgREST', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    expect(supabaseChoice()).toBeChecked();
    expect(backendRadio('Supabase PostgREST')).toBeChecked();
    expect(within(step('Build Your Backend')).getByRole('link', { name: /Supabase PostgREST/ })).toHaveAttribute(
      'href',
      'https://docs.powersync.com/handling-writes/write-path/supabase-postgrest'
    );
  });

  it('opens Supabase’s routes on its most common one, and switches to the Edge Function', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(supabaseChoice());
    expect(backendRadio('Supabase PostgREST')).toBeChecked();

    await user.click(backendRadio('Supabase Edge Function'));
    expect(backendRadio('Supabase Edge Function')).toBeChecked();
    expect(supabaseChoice(), 'Supabase stays picked').toBeChecked();
    expect(
      within(step('Build Your Backend')).getByRole('link', { name: /Supabase Edge Function/ })
    ).toBeInTheDocument();
  });

  it('shows each Supabase route’s badge and trade-off', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(supabaseChoice());

    expect(backendRadio('Supabase PostgREST').closest('label')).toHaveTextContent(
      /Most Common.*Transactions aren’t atomic/s
    );
    expect(backendRadio('Supabase Edge Function').closest('label')).toHaveTextContent(
      /New.*Applies each transaction atomically/s
    );
  });

  it('shows the reference connector filled with the client URL for the Reference API', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(backendRadio('Reference API'));
    expect(
      within(step('Connect Your Client')).getByText('Choose your app language to see its connector.')
    ).toBeInTheDocument();
    await chooseLanguage(user, 'TypeScript');

    const connector = await screen.findByTestId('file-PowerSyncConnector.ts');
    expect(connector).toHaveTextContent(CLIENT_URL);
    expect(connector).not.toHaveTextContent(PLACEHOLDER);
    expect(connector).not.toHaveTextContent('supabase-js');
    expect(
      within(step('Build Your Backend')).getByRole('link', { name: /Reference Write Implementation/ })
    ).toBeInTheDocument();
  });

  it('shows the Supabase connector and the PowerSync URL to configure for PostgREST', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'TypeScript');

    expect(await screen.findByTestId('file-PowerSyncConnector.ts')).toHaveTextContent('supabase-js');
    expect(within(step('Connect Your Client')).getByText(CLIENT_URL)).toBeInTheDocument();
  });

  it('falls back to the generic connector, and says so, for an SDK without a Supabase connector', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'Rust');

    expect(await screen.findByTestId('file-src/connector.rs')).toHaveTextContent(CLIENT_URL);
    expect(screen.getByText(/There’s no Supabase connector for Rust yet/)).toBeInTheDocument();
  });

  it('gives an Existing API the uploadData prompt instead of a connector', async () => {
    const user = userEvent.setup();
    const onPrompt = vi.fn();
    renderWithInstanceData(<WritePathHarness onPrompt={onPrompt} />, { instanceData: instance() });

    await user.click(backendRadio('Existing API'));

    expect(within(step('Connect Your Client')).getByTestId('prompt-existing-api')).toBeInTheDocument();
    expect(onPrompt).toHaveBeenCalledWith(expect.objectContaining({ prompt: expect.stringContaining('uploadData') }));
    expect(screen.queryByTestId(/^file-/)).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'App Language' }), 'the prompt works in any language').toBeNull();
  });

  it('gives Own Stack the build-your-own-backend prompt', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(backendRadio('Own Stack'));

    expect(within(step('Build Your Backend')).getByTestId('prompt-build-your-own-backend')).toBeInTheDocument();
  });

  it('opens on the language Client SDK Setup remembered for the instance', async () => {
    localStorage.setItem('powersync-dashboard:client-sdk-language:instance_1', 'dart');
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    expect(languageSelect()).toHaveTextContent('Dart');
  });

  it('remembers the language picked here for Client SDK Setup', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    await chooseLanguage(user, 'Kotlin');

    expect(localStorage.getItem('powersync-dashboard:client-sdk-language:instance_1')).toBe('kotlin');
  });

  it('resets the Write Backend when the instance changes', async () => {
    const user = userEvent.setup();
    const rendered = renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1' })
    });
    await user.click(backendRadio('Own Stack'));

    rendered.setInstanceData(instance({ instanceId: 'instance_2', supabaseAuth: true }));

    expect(backendRadio('Supabase PostgREST')).toBeChecked();
    expect(backendRadio('Own Stack')).not.toBeChecked();
  });
});
