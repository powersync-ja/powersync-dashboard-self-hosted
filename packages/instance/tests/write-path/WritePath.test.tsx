import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
const WRITE_PATH_DOCS = 'https://docs.powersync.com/handling-writes/write-path';

/** Composes the feature the way an app's Write Setup page does. */
function WritePathHarness({ onPrompt }: { onPrompt?: (prompt: WritePathPrompt) => void }) {
  const { connectionUrls } = useInstanceData();
  const { writeBackend, language, selectWriteBackend, selectLanguage } = useWritePathSelection();
  return (
    <>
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
  within(screen.getByRole('radiogroup', { name: 'Backend' })).getByRole('radio', {
    name: /^Supabase Your source database/
  });
const languageSelect = () => screen.getByRole('combobox', { name: /Select Your App Language/i });
/** The numbered steps: Step 1 sets up the backend, Step 2 the app. */
const steps = () => within(screen.getByRole('list')).getAllByRole('listitem');
const setupStep = () => steps()[0]!;
const clientStep = () => steps()[1]!;
const learnMore = (step: HTMLElement) => within(step).getByRole('link', { name: /Learn more/ });

const chooseLanguage = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
  await user.click(languageSelect());
  await user.click(screen.getByRole('option', { name: label }));
};

describe('Write Path guide', () => {
  it('asks for a Write Backend before showing the steps', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    expect(screen.queryByRole('list'), 'no steps until a backend is picked').toBeNull();
    expect(
      screen.queryByRole('combobox', { name: /Select Your App Language/i }),
      'no uploader to pick a language for'
    ).toBeNull();
  });

  it('offers four choices, with Supabase’s options hidden until Supabase is picked', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    const choices = within(screen.getByRole('radiogroup', { name: 'Backend' })).getAllByRole('radio');
    expect(choices).toHaveLength(4);
    expect(screen.queryByRole('radiogroup', { name: 'Supabase Option' })).toBeNull();
  });

  it('starts an instance that uses Supabase auth on Supabase PostgREST', () => {
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    expect(supabaseChoice()).toBeChecked();
    expect(backendRadio('Supabase PostgREST')).toBeChecked();
    expect(setupStep()).toHaveTextContent(/row level security policies allow your app’s mutations/);
    expect(setupStep()).toHaveTextContent(/nothing to deploy/);
    expect(learnMore(setupStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/supabase-postgrest`);
    expect(clientStep()).toHaveTextContent(/writes queued mutations to your Supabase tables/);
  });

  it('opens Supabase’s options on its most common one, and switches to the Edge Function', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(supabaseChoice());
    expect(backendRadio('Supabase PostgREST')).toBeChecked();

    await user.click(backendRadio('Supabase Edge Function'));
    expect(backendRadio('Supabase Edge Function')).toBeChecked();
    expect(supabaseChoice(), 'Supabase stays picked').toBeChecked();
    expect(setupStep()).toHaveTextContent(/Deploy the reference write endpoint as an Edge Function/);
    expect(learnMore(setupStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/supabase-edge-function`);
    expect(clientStep()).toHaveTextContent(/Pass it the Supabase authenticator from Read Setup/);
    expect(await screen.findByTestId('file-PowerSyncUploader.ts'), 'the reference uploader').toBeInTheDocument();
    expect(screen.queryByTestId('file-SupabaseUploader.ts')).toBeNull();
  });

  it('shows each Supabase option’s badge and trade-off', async () => {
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
    expect(languageSelect(), 'TypeScript, as Read Setup starts').toHaveTextContent('TypeScript');

    const uploader = await screen.findByTestId('file-PowerSyncUploader.ts');
    expect(uploader).toHaveTextContent(CLIENT_URL);
    expect(uploader).not.toHaveTextContent(PLACEHOLDER);
    expect(uploader).not.toHaveTextContent('supabase-js');
    expect(setupStep()).toHaveTextContent(/Deploy the reference write endpoint in front of your source database/);
    expect(learnMore(setupStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/reference-write-implementation`);
    expect(clientStep()).toHaveTextContent(/using the authenticator from Read Setup/);
  });

  it.each([
    ['Supabase PostgREST', 'supabase-postgrest#uploader-examples'],
    ['Supabase Edge Function', 'supabase-edge-function#connect-your-app'],
    ['Existing API', 'existing-api#what-uploaddata-must-do'],
    ['Reference Implementation', 'reference-write-implementation#connect-your-app'],
    ['Own Stack', 'reference-write-implementation#connect-your-app']
  ])('links Step 2 for %s to the docs that explain its code', async (backend, path) => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await user.click(backendRadio(backend));

    expect(learnMore(clientStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/${path}`);
  });

  it('shows the Supabase uploader and the PowerSync URL to configure for PostgREST', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'TypeScript');

    expect(await screen.findByTestId('file-SupabaseUploader.ts')).toHaveTextContent('supabase-js');
    expect(clientStep()).toHaveTextContent(/using the Supabase authenticator from Read Setup/);
    expect(screen.getByText(CLIENT_URL)).toBeInTheDocument();
  });

  it('falls back to the reference uploader, and says so, for an SDK without a Supabase uploader', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await chooseLanguage(user, 'Rust');

    expect(await screen.findByTestId('file-src/uploader.rs')).toHaveTextContent(CLIENT_URL);
    expect(clientStep()).toHaveTextContent(/There’s no Supabase uploader for Rust yet/);
    expect(clientStep()).toHaveTextContent(/works with the Supabase Edge Function option instead/);
    expect(screen.queryByText(CLIENT_URL), 'the reference uploader has the URL in its code').toBeNull();

    await user.click(screen.getByRole('button', { name: 'Switch to Edge Function' }));

    expect(backendRadio('Supabase Edge Function')).toBeChecked();
  });

  it('tells Edge Function users to write a Supabase authenticator for an SDK without one', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance({ supabaseAuth: true }) });

    await user.click(backendRadio('Supabase Edge Function'));
    await chooseLanguage(user, 'Rust');

    expect(await screen.findByTestId('file-src/uploader.rs')).toBeInTheDocument();
    expect(clientStep()).toHaveTextContent(/There’s no Supabase authenticator for Rust yet/);
    expect(clientStep()).not.toHaveTextContent(/Pass it the Supabase authenticator from Read Setup/);
    expect(learnMore(clientStep())).toHaveAttribute(
      'href',
      'https://docs.powersync.com/configuration/auth/supabase-auth#standard-supabase-auth'
    );
  });

  it('gives an Existing API the uploader prompt instead of an uploader', async () => {
    const user = userEvent.setup();
    const onPrompt = vi.fn();
    renderWithInstanceData(<WritePathHarness onPrompt={onPrompt} />, { instanceData: instance() });

    await user.click(backendRadio('Existing API'));

    expect(screen.getByTestId('prompt-existing-api')).toBeInTheDocument();
    expect(learnMore(setupStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/existing-api#what-your-api-must-do`);
    expect(clientStep()).toHaveTextContent(/Write a mutation uploader that uploads queued mutations to your API/);
    expect(onPrompt).toHaveBeenCalledWith(expect.objectContaining({ prompt: expect.stringContaining('uploadData') }));
    expect(screen.queryByTestId(/^file-/)).toBeNull();
    expect(
      screen.queryByRole('combobox', { name: /Select Your App Language/i }),
      'the prompt works in any language'
    ).toBeNull();
  });

  it('gives Own Stack the build-your-own-backend prompt and the reference uploader', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<WritePathHarness />, { instanceData: instance() });

    await user.click(backendRadio('Own Stack'));

    expect(screen.getByTestId('prompt-build-your-own-backend')).toBeInTheDocument();
    expect(learnMore(setupStep())).toHaveAttribute('href', `${WRITE_PATH_DOCS}/build-your-own-write-endpoint`);
    expect(await screen.findByTestId('file-PowerSyncUploader.ts')).toBeInTheDocument();
  });

  it('opens on the language Read Setup remembered for the instance', async () => {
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

  it('remembers the language picked here for Read Setup', async () => {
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
