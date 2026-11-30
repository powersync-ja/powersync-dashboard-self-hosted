import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryInstanceData } from '../../src/testing';
import { useInstanceData } from '../../src/instance-data/InstanceDataProvider';
import { useWritePathSelection } from '../../src/write-path/useWritePathSelection';
import { WriteBackendSelector } from '../../src/write-path/WriteBackendSelector';
import { WritePathOverview } from '../../src/write-path/WritePathOverview';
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

/** Composes the feature the way an app's Write Endpoint page does. */
function WritePathHarness({ onPrompt }: { onPrompt?: (prompt: WritePathPrompt) => void }) {
  const { connectionUrls } = useInstanceData();
  const { writeBackend, language, selectWriteBackend, selectLanguage } = useWritePathSelection();
  return (
    <>
      <WritePathOverview writeBackend={writeBackend} />
      <WriteBackendSelector writeBackend={writeBackend} onWriteBackendChange={selectWriteBackend} />
      <WritePathSteps
        writeBackend={writeBackend}
        onWriteBackendChange={selectWriteBackend}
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
  it('asks for a Write Backend before showing either step', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    expect(within(step('Set Up Your Write Endpoint')).getByText('Choose a Write Backend above.')).toBeInTheDocument();
    expect(within(step('Add the Uploader to Your App')).getByText('Choose a Write Backend above.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'App Language' }), 'no uploader to pick a language for').toBeNull();
  });

  it('offers four choices, with Supabase’s routes hidden until Supabase is picked', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    const choices = within(screen.getByRole('radiogroup', { name: 'Write Backend' })).getAllByRole('radio');
    expect(choices).toHaveLength(4);
    expect(screen.queryByRole('radiogroup', { name: 'Supabase Write Backend' })).toBeNull();
  });

  it('starts an instance that uses Supabase auth on Supabase PostgREST', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    expect(supabaseChoice()).toBeChecked();
    expect(backendRadio('Supabase PostgREST')).toBeChecked();
    const setupStep = step('Use Supabase as Your Write Endpoint');
    expect(setupStep).toHaveTextContent(/nothing to deploy/);
    expect(within(setupStep).getByRole('link', { name: /Supabase PostgREST/ })).toHaveAttribute(
      'href',
      'https://docs.powersync.com/handling-writes/write-path/supabase-postgrest'
    );
    expect(within(setupStep).getByRole('link', { name: /Row Level Security/ })).toHaveAttribute(
      'href',
      'https://supabase.com/docs/guides/database/postgres/row-level-security'
    );
    expect(step('Add the Uploader to Your App')).toHaveTextContent(/Supabase uploader writes queued mutations/);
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
      within(step('Deploy the Edge Function')).getByRole('link', { name: /Supabase Edge Function/ })
    ).toBeInTheDocument();
    expect(
      within(step('Deploy the Edge Function')).getByRole('link', { name: /Row Level Security/ })
    ).toBeInTheDocument();
    expect(step('Add the Uploader to Your App')).toHaveTextContent(/uploads queued mutations to your Edge Function/);
    expect(step('Add the Uploader to Your App')).toHaveTextContent(/Use it with the Supabase authenticator/);
    expect(await screen.findByTestId('file-PowerSyncUploader.ts'), 'the reference uploader').toBeInTheDocument();
    expect(screen.queryByTestId('file-SupabaseUploader.ts')).toBeNull();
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

  it('shows the reference uploader filled with the client URL for the Reference Implementation', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(backendRadio('Reference Implementation'));
    expect(languageSelect(), 'TypeScript, as Client SDK Setup starts').toHaveTextContent('TypeScript');

    const uploader = await screen.findByTestId('file-PowerSyncUploader.ts');
    expect(uploader).toHaveTextContent(CLIENT_URL);
    expect(uploader).not.toHaveTextContent(PLACEHOLDER);
    expect(uploader).not.toHaveTextContent('supabase-js');
    expect(step('Add the Uploader to Your App')).toHaveTextContent(/Uses the authenticator from Read Setup/);
    expect(
      within(step('Deploy the Reference API')).getByRole('link', { name: /Reference Write Implementation/ })
    ).toBeInTheDocument();
  });

  it.each([
    ['Supabase PostgREST', 'Uploader Examples', 'supabase-postgrest#uploader-examples'],
    ['Supabase Edge Function', 'Connect Your App', 'supabase-edge-function#connect-your-app'],
    ['Existing API', 'What uploadData() Must Do', 'existing-api#what-uploaddata-must-do'],
    ['Reference Implementation', 'Connect Your App', 'reference-write-implementation#connect-your-app'],
    ['Own Stack', 'Connect Your App', 'reference-write-implementation#connect-your-app']
  ])('links Step 2 for %s to the docs that explain its code', async (backend, label, path) => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await user.click(backendRadio(backend));

    expect(within(step('Add the Uploader to Your App')).getByRole('link', { name: label })).toHaveAttribute(
      'href',
      `https://docs.powersync.com/handling-writes/write-path/${path}`
    );
  });

  it('keeps one diagram, switching it to the chosen Write Backend’s when the docs draw one', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });
    const diagram = () => {
      const images = screen.getAllByRole('img');
      expect(images, 'the page has one diagram').toHaveLength(1);
      return images[0];
    };

    expect(diagram(), 'PostgREST has no diagram of its own').toHaveAccessibleName(/^The Write Path:/);
    expect(screen.getByText(/^The Write Path, from your app’s local database/)).toBeInTheDocument();

    await user.click(backendRadio('Supabase Edge Function'));
    expect(diagram()).toHaveAccessibleName(/Supabase Edge Function/);
    expect(screen.getByText('The Write Path with the Supabase Edge Function.')).toBeInTheDocument();

    await user.click(backendRadio('Reference Implementation'));
    expect(diagram()).toHaveAccessibleName(/reference write endpoint, a Node\.js server/);

    await user.click(backendRadio('Existing API'));
    expect(diagram(), 'back to the general Write Path').toHaveAccessibleName(/^The Write Path:/);
    expect(screen.queryByText(/The Write Path with the/)).toBeNull();
    expect(screen.getByText(/^The Write Path, from your app’s local database/)).toBeInTheDocument();
  });

  it('shows the Supabase uploader and the PowerSync URL to configure for PostgREST', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'TypeScript');

    expect(await screen.findByTestId('file-SupabaseUploader.ts')).toHaveTextContent('supabase-js');
    expect(step('Add the Uploader to Your App')).toHaveTextContent(/Uses the Supabase authenticator from Read Setup/);
    expect(within(step('Add the Uploader to Your App')).getByText(CLIENT_URL)).toBeInTheDocument();
  });

  it('falls back to the reference uploader, and says so, for an SDK without a Supabase uploader', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'Rust');

    expect(await screen.findByTestId('file-src/uploader.rs')).toHaveTextContent(CLIENT_URL);
    expect(screen.getByText(/There’s no Supabase uploader for Rust yet/)).toHaveTextContent(
      /works with the Supabase Edge Function route instead/
    );
    expect(step('Add the Uploader to Your App')).not.toHaveTextContent(/Uses the authenticator from Read Setup/);

    await user.click(screen.getByRole('button', { name: 'Switch to Edge Function' }));

    expect(backendRadio('Supabase Edge Function')).toBeChecked();
  });

  it('tells Edge Function users to write a Supabase authenticator for an SDK without one', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await user.click(backendRadio('Supabase Edge Function'));
    await chooseLanguage(user, 'Rust');

    expect(await screen.findByTestId('file-src/uploader.rs')).toBeInTheDocument();
    const clientStep = step('Add the Uploader to Your App');
    expect(clientStep).toHaveTextContent(/There’s no Supabase authenticator for Rust yet/);
    expect(clientStep).not.toHaveTextContent(/Use it with the Supabase authenticator from Read Setup/);
    expect(within(clientStep).getByRole('link', { name: /Supabase Auth/ })).toHaveAttribute(
      'href',
      'https://docs.powersync.com/configuration/auth/supabase-auth#standard-supabase-auth'
    );
  });

  it('gives an Existing API the uploader prompt instead of an uploader', async () => {
    const user = userEvent.setup();
    const onPrompt = vi.fn();
    renderWithInstanceData(<WritePathHarness onPrompt={onPrompt} />, { instanceData: instance() });

    await user.click(backendRadio('Existing API'));

    expect(within(step('Add the Uploader to Your App')).getByTestId('prompt-existing-api')).toBeInTheDocument();
    const setupStep = step('Use Your Existing API');
    expect(setupStep.querySelector('[data-slot=card-content]'), 'nothing to set up, so only the header').toBeNull();
    expect(within(setupStep).getByRole('link', { name: /What Your API Must Do/ })).toHaveAttribute(
      'href',
      'https://docs.powersync.com/handling-writes/write-path/existing-api#what-your-api-must-do'
    );
    expect(step('Add the Uploader to Your App')).toHaveTextContent(
      /Write a mutation uploader that uploads queued mutations/
    );
    expect(onPrompt).toHaveBeenCalledWith(expect.objectContaining({ prompt: expect.stringContaining('uploadData') }));
    expect(screen.queryByTestId(/^file-/)).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'App Language' }), 'the prompt works in any language').toBeNull();
  });

  it('gives Own Stack the build-your-own-backend prompt', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(backendRadio('Own Stack'));

    expect(within(step('Build Your Write Endpoint')).getByTestId('prompt-build-your-own-backend')).toBeInTheDocument();
  });

  it('opens on the language Client SDK Setup remembered for the instance', async () => {
    localStorage.setItem('powersync-dashboard:client-sdk-language:instance_1', 'dart');
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    expect(languageSelect()).toHaveTextContent('Dart');
  });

  it('does not remember the default language until one is picked', () => {
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    expect(languageSelect()).toHaveTextContent('TypeScript');
    expect(localStorage.getItem('powersync-dashboard:client-sdk-language:instance_1')).toBeNull();
  });

  it('remembers the language picked here for Client SDK Setup', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    await chooseLanguage(user, 'Kotlin');

    expect(localStorage.getItem('powersync-dashboard:client-sdk-language:instance_1')).toBe('kotlin');
  });

  it('remembers the Write Backend picked for the instance', async () => {
    const user = userEvent.setup();
    const first = renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1' })
    });
    await user.click(backendRadio('Own Stack'));
    first.unmount();

    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ instanceId: 'instance_1' }) });

    expect(backendRadio('Own Stack')).toBeChecked();
  });

  it('prefers the remembered Write Backend over the Supabase auth default', () => {
    localStorage.setItem('powersync-dashboard:write-backend:instance_1', 'reference-api');
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    expect(backendRadio('Reference Implementation')).toBeChecked();
    expect(supabaseChoice()).not.toBeChecked();
  });

  it('ignores a remembered Write Backend that no longer exists', () => {
    localStorage.setItem('powersync-dashboard:write-backend:instance_1', 'write-route');
    renderWithInstanceData(<WritePathHarness />, {
      instanceData: instance({ instanceId: 'instance_1', supabaseAuth: true })
    });

    expect(backendRadio('Supabase PostgREST')).toBeChecked();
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
