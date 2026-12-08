import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import javascriptIcon from '../../src/client-sdk-setup/brands/javascript.svg';
import typescriptIcon from '../../src/client-sdk-setup/brands/typescript.svg';
import { ClientSdkSetup, type ClientSdkNextStepLinks } from '../../src/client-sdk-setup/ClientSdkSetup';
import type { InstanceSchema } from '../../src/instance-data/InstanceData';
import { createInMemoryInstanceData } from '../../src/testing';
import { renderWithInstanceData } from '../lib/render';

vi.mock('@powersync-dashboard/ui/monaco', () => ({
  // Monaco doesn't run under jsdom; the file's name and text are what the person copies.
  MonacoCodeViewer: ({ code, filename }: { code: string; filename: string }) => (
    <pre data-testid={`file-${filename}`}>{code}</pre>
  )
}));

const SYNC_CONFIG = `bucket_definitions:
  global:
    data:
      - SELECT * FROM todos
`;

const SOURCE_SCHEMA: InstanceSchema = {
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
                { name: 'id', type: 'uuid', pg_type: 'uuid' },
                { name: 'description', type: 'text', pg_type: 'text' }
              ]
            }
          ]
        }
      ]
    }
  ],
  defaultSchema: 'public'
};

const deployedInstance = (overrides: Parameters<typeof createInMemoryInstanceData>[0] = {}) =>
  createInMemoryInstanceData({ syncConfig: { active: { content: SYNC_CONFIG } }, schema: SOURCE_SCHEMA, ...overrides });

const languageSelect = () => screen.getByRole('combobox', { name: /select your app language/i });

const chooseLanguage = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
  await user.click(languageSelect());
  await user.click(screen.getByRole('option', { name: label }));
};

/** Only the Supabase authenticators use the Supabase client; the custom ones merely mention Supabase. */
const SUPABASE_CLIENT = /supabase-js/;

const schemaStep = () => screen.getByText(/Copy the generated schema into your app/).closest('li')!;

describe('ClientSdkSetup', () => {
  it('generates the TypeScript schema and an authenticator that points at the adapter’s client URL', async () => {
    const instanceData = deployedInstance({ connectionUrls: { client: 'https://client.example.com' } });
    renderWithInstanceData(<ClientSdkSetup />, { instanceData });

    const schema = await screen.findByTestId('file-schema.ts');
    expect(schema).toHaveTextContent('todos');
    expect(schema).toHaveTextContent('description');
    expect(screen.getByRole('tab', { name: 'schema.ts' })).toHaveAttribute('data-state', 'active');

    await userEvent.setup().click(await screen.findByRole('tab', { name: 'PowerSyncAuthenticator.ts' }));
    const authenticator = await screen.findByTestId('file-PowerSyncAuthenticator.ts');
    expect(authenticator).toHaveTextContent('https://client.example.com');
    expect(authenticator).not.toHaveTextContent('[Your PowerSync instance URL or self-hosted endpoint]');
    expect(instanceData.trackedEvents).toEqual([{ name: 'client-schema-generate' }]);
  });

  it('generates the schema and authenticator for the SDK a person picks, and reports the choice', async () => {
    const user = userEvent.setup();
    const onLanguageChange = vi.fn();
    renderWithInstanceData(<ClientSdkSetup onLanguageChange={onLanguageChange} />, {
      instanceData: deployedInstance()
    });
    await screen.findByTestId('file-schema.ts');

    await chooseLanguage(user, 'Dart');

    expect(onLanguageChange).toHaveBeenCalledWith('dart');
    expect(await screen.findByRole('tab', { name: 'schema.dart' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'lib/powersync_authenticator.dart' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'schema.ts' })).not.toBeInTheDocument();
  });

  it('opens on the SDK the app asks for', async () => {
    renderWithInstanceData(<ClientSdkSetup initialLanguage="kotlin" />, { instanceData: deployedInstance() });

    expect(await screen.findByRole('tab', { name: 'schema.kt' })).toBeInTheDocument();
    expect(languageSelect()).toHaveTextContent('Kotlin');
  });

  describe('remembered language', () => {
    it('opens on the SDK last picked for the instance', async () => {
      const user = userEvent.setup();
      const first = renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance() });
      await screen.findByTestId('file-schema.ts');
      await chooseLanguage(user, 'Dart');
      first.unmount();

      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance() });

      expect(await screen.findByRole('tab', { name: 'schema.dart' })).toBeInTheDocument();
      expect(languageSelect()).toHaveTextContent('Dart');
    });

    it('lets the SDK the app asks for win over the remembered one', async () => {
      localStorage.setItem('powersync-dashboard:client-sdk-language:instance_1', 'dart');
      renderWithInstanceData(<ClientSdkSetup initialLanguage="kotlin" />, { instanceData: deployedInstance() });

      expect(await screen.findByRole('tab', { name: 'schema.kt' })).toBeInTheDocument();
    });

    it('doesn’t carry one instance’s language to another', async () => {
      localStorage.setItem('powersync-dashboard:client-sdk-language:instance_1', 'dart');
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance({ instanceId: 'instance_2' }) });

      expect(await screen.findByRole('tab', { name: 'schema.ts' })).toBeInTheDocument();
    });

    it('falls back to TypeScript when storage can’t be read', async () => {
      const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked');
      });
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance() });

      expect(await screen.findByRole('tab', { name: 'schema.ts' })).toBeInTheDocument();
      getItem.mockRestore();
    });
  });

  it('gives TypeScript its own logo instead of the JavaScript one', async () => {
    const user = userEvent.setup();
    renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance() });

    await user.click(languageSelect());

    // Vite inlines small SVGs as data URLs, so compare against the imported assets rather than file names.
    const iconFor = (label: string) =>
      screen.getByRole('option', { name: label }).querySelector('img')?.getAttribute('src');
    expect(iconFor('TypeScript')).toBe(typescriptIcon);
    expect(iconFor('JavaScript')).toBe(javascriptIcon);
    expect(typescriptIcon).not.toBe(javascriptIcon);
  });

  it('passes the selected SDK and the files ready to copy to the app’s own controls', async () => {
    renderWithInstanceData(
      <ClientSdkSetup
        renderLanguageAction={(language) => <a href={language.docsUrl}>SDK Docs</a>}
        renderFilesFooter={({ files, language }) => (
          <p>
            {language.label}: {files.map((file) => file.filename).join(', ')}
          </p>
        )}
      />,
      { instanceData: deployedInstance() }
    );

    expect(screen.getByRole('link', { name: 'SDK Docs' })).toHaveAttribute(
      'href',
      'https://docs.powersync.com/client-sdks/reference/javascript-web'
    );
    expect(await screen.findByText('TypeScript: schema.ts, PowerSyncAuthenticator.ts')).toBeInTheDocument();
  });

  describe('next steps', () => {
    const nextStepLinks: ClientSdkNextStepLinks = {
      renderDevelopmentTokenLink: ({ label, className }) => (
        <a href="#development-token" className={className}>
          {label}
        </a>
      ),
      renderWriteSetupLink: ({ label, className }) => (
        <a href="#write-setup" className={className}>
          {label}
        </a>
      )
    };

    const nextSteps = () => screen.getByRole('region', { name: 'Next Steps' });

    it('points to a development token and to the uploader through the app’s links', () => {
      renderWithInstanceData(<ClientSdkSetup nextStepLinks={nextStepLinks} />, { instanceData: deployedInstance() });

      expect(within(nextSteps()).getByRole('link', { name: 'development token' })).toHaveAttribute(
        'href',
        '#development-token'
      );
      expect(within(nextSteps()).getByRole('link', { name: 'Write Setup' })).toHaveAttribute('href', '#write-setup');
      expect(nextSteps()).toHaveTextContent(
        'Before your app writes data, add a mutation uploader on the Write Setup page. Otherwise, synced data stops updating once your app writes.'
      );
    });

    it('points to the live queries docs for reading the synced data', () => {
      renderWithInstanceData(<ClientSdkSetup nextStepLinks={nextStepLinks} />, { instanceData: deployedInstance() });

      expect(within(nextSteps()).getByRole('link', { name: 'live queries' })).toHaveAttribute(
        'href',
        'https://docs.powersync.com/client-sdks/watch-queries'
      );
    });

    it('points to subscribing for an instance on Sync Streams', async () => {
      renderWithInstanceData(<ClientSdkSetup nextStepLinks={nextStepLinks} />, {
        instanceData: deployedInstance({
          syncConfig: {
            active: { content: 'config:\n  edition: 3\nstreams:\n  todos:\n    query: SELECT * FROM todos\n' }
          }
        })
      });

      expect(await within(nextSteps()).findByRole('link', { name: 'Subscribe to the Sync Streams' })).toHaveAttribute(
        'href',
        'https://docs.powersync.com/sync/streams/client-usage'
      );
      expect(nextSteps()).toHaveTextContent(
        'Subscribe to the Sync Streams your app needs, unless they auto-subscribe, and build a reactive UI with live queries.'
      );
    });

    it('leaves out subscribing for an instance on Sync Rules, which syncs without subscriptions', async () => {
      renderWithInstanceData(<ClientSdkSetup nextStepLinks={nextStepLinks} />, { instanceData: deployedInstance() });

      // The schema is generated from the sync config, so once it shows, the config's format is known.
      await screen.findByTestId('file-schema.ts');
      expect(
        within(nextSteps()).queryByRole('link', { name: 'Subscribe to the Sync Streams' })
      ).not.toBeInTheDocument();
      expect(nextSteps()).toHaveTextContent(
        'Build a reactive UI with live queries, which update in real time as local or synced data changes.'
      );
    });

    it('leaves out the development token while the Supabase authenticator, which uses the session’s token, is shown', async () => {
      const user = userEvent.setup();
      renderWithInstanceData(<ClientSdkSetup nextStepLinks={nextStepLinks} />, {
        instanceData: deployedInstance({ supabaseAuth: true })
      });

      expect(within(nextSteps()).queryByRole('link', { name: 'development token' })).not.toBeInTheDocument();
      expect(within(nextSteps()).getByRole('link', { name: 'Write Setup' })).toBeInTheDocument();

      await user.click(screen.getByLabelText(/Use Supabase Auth/i));

      expect(within(nextSteps()).getByRole('link', { name: 'development token' })).toBeInTheDocument();
    });

    it('shows no next steps when the app gives no links', () => {
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance() });

      expect(screen.queryByRole('region', { name: 'Next Steps' })).not.toBeInTheDocument();
    });
  });

  describe('Supabase authenticator', () => {
    it('starts on the Supabase authenticator for an instance that uses Supabase auth', async () => {
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance({ supabaseAuth: true }) });

      expect(screen.getByLabelText(/Use Supabase Auth/i)).toBeChecked();
      await userEvent.setup().click(await screen.findByRole('tab', { name: 'SupabaseAuthenticator.ts' }));
      expect(await screen.findByTestId('file-SupabaseAuthenticator.ts')).toHaveTextContent(SUPABASE_CLIENT);
    });

    it('links the docs that explain the authenticator shown', async () => {
      const user = userEvent.setup();
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: createInMemoryInstanceData() });
      const docsLink = () =>
        within(screen.getByText(/Copy the authenticator into your app/).closest('li')!).getByRole('link', {
          name: /Learn more/
        });

      expect(docsLink()).toHaveAttribute(
        'href',
        'https://docs.powersync.com/configuration/app-backend/client-side-integration#authenticator'
      );

      await user.click(screen.getByLabelText(/Use Supabase Auth/i));

      expect(docsLink()).toHaveAttribute(
        'href',
        'https://docs.powersync.com/configuration/auth/supabase-auth#standard-supabase-auth'
      );
    });

    it('hides the Supabase authenticator for an instance that doesn’t use Supabase auth', () => {
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: deployedInstance({ supabaseAuth: false }) });

      expect(screen.queryByLabelText(/Use Supabase Auth/i)).not.toBeInTheDocument();
    });

    it('offers the Supabase authenticator switched off when the app doesn’t know the instance’s auth', async () => {
      const user = userEvent.setup();
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: createInMemoryInstanceData() });

      const toggle = screen.getByLabelText(/Use Supabase Auth/i);
      expect(toggle).not.toBeChecked();
      expect(await screen.findByTestId('file-PowerSyncAuthenticator.ts')).not.toHaveTextContent(SUPABASE_CLIENT);

      await user.click(toggle);

      await waitFor(() =>
        expect(screen.getByTestId('file-SupabaseAuthenticator.ts')).toHaveTextContent(SUPABASE_CLIENT)
      );
    });

    it('disables the toggle and serves the custom authenticator for an SDK without a Supabase example', async () => {
      const user = userEvent.setup();
      renderWithInstanceData(<ClientSdkSetup />, { instanceData: createInMemoryInstanceData({ supabaseAuth: true }) });

      await chooseLanguage(user, 'Rust');

      const toggle = screen.getByLabelText(/Use Supabase Auth/i);
      expect(toggle).toBeDisabled();
      expect(toggle).not.toBeChecked();
      expect(await screen.findByRole('tab', { name: 'src/authenticator.rs' })).toBeInTheDocument();

      await user.hover(screen.getByText('Use Supabase Auth'));
      expect(await screen.findAllByText('No Supabase example is available for Rust yet.')).not.toHaveLength(0);
    });
  });

  describe('schema states', () => {
    it('explains that nothing is deployed yet and still offers the authenticator', async () => {
      const user = userEvent.setup();
      const instanceData = createInMemoryInstanceData({ schema: SOURCE_SCHEMA });
      renderWithInstanceData(<ClientSdkSetup />, { instanceData });

      expect(await within(schemaStep()).findByText('Unavailable')).toBeInTheDocument();
      expect(await screen.findByTestId('file-PowerSyncAuthenticator.ts')).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'schema.ts' })).not.toBeInTheDocument();

      await user.hover(within(schemaStep()).getByText('Unavailable'));
      expect(await screen.findAllByText('Deploy Sync Streams to generate a client-side schema.')).not.toHaveLength(0);
    });

    it('says why when the instance can’t report its schema, without asking for it', async () => {
      const user = userEvent.setup();
      const instanceData = deployedInstance({
        capabilities: { schema: { status: 'unavailable', reason: 'No Database Connection configured' } }
      });
      renderWithInstanceData(<ClientSdkSetup />, { instanceData });

      await user.hover(within(schemaStep()).getByText('Unavailable'));

      expect(await screen.findAllByText('No Database Connection configured')).not.toHaveLength(0);
      expect(instanceData.schemaRequestCount).toBe(0);
    });

    it('shows the schema as loading while capabilities are still unknown', () => {
      renderWithInstanceData(<ClientSdkSetup />, {
        instanceData: deployedInstance({ capabilities: { schema: { status: 'unknown' } } })
      });

      expect(within(schemaStep()).getByRole('status')).toHaveTextContent('Generating');
    });

    it('reports a schema that couldn’t be read', async () => {
      const user = userEvent.setup();
      const instanceData = deployedInstance();
      instanceData.failNextSchema(new Error('The source database is unreachable'));
      renderWithInstanceData(<ClientSdkSetup />, { instanceData });

      const status = await within(schemaStep()).findByText('Unable to Generate');
      await user.hover(status);

      expect(await screen.findAllByText('The source database is unreachable')).not.toHaveLength(0);
      expect(screen.getByTestId('file-PowerSyncAuthenticator.ts')).toBeInTheDocument();
    });

    it('reports deployed sync config that can’t be generated from', async () => {
      renderWithInstanceData(<ClientSdkSetup />, {
        instanceData: deployedInstance({ syncConfig: { active: { content: 'bucket_definitions: [' } } })
      });

      expect(await within(schemaStep()).findByText('Unable to Generate')).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: 'schema.ts' })).not.toBeInTheDocument();
    });

    it('generates from the sync config still deploying, the one clients get next', async () => {
      renderWithInstanceData(<ClientSdkSetup />, {
        instanceData: deployedInstance({
          syncConfig: {
            active: { content: SYNC_CONFIG },
            deploying: { content: SYNC_CONFIG.replace('todos', 'todos AS tasks') }
          }
        })
      });

      expect(await screen.findByTestId('file-schema.ts')).toHaveTextContent('tasks');
    });
  });

  it('never shows the previous instance’s schema or client URL after switching instance', async () => {
    const first = deployedInstance({
      instanceId: 'instance_1',
      connectionUrls: { client: 'https://first.example.com' },
      supabaseAuth: true
    });
    const second = createInMemoryInstanceData({
      instanceId: 'instance_2',
      connectionUrls: { client: 'https://second.example.com' },
      syncConfig: { active: { content: SYNC_CONFIG.replace('todos', 'todos AS second_tasks') } },
      schema: SOURCE_SCHEMA,
      supabaseAuth: undefined
    });
    const rendered = renderWithInstanceData(<ClientSdkSetup />, { instanceData: first });
    expect(await screen.findByTestId('file-schema.ts')).toHaveTextContent('todos');

    rendered.setInstanceData(second);

    expect(screen.queryByTestId('file-schema.ts'), 'the first instance’s schema is gone at once').toBeNull();
    expect(
      screen.getByLabelText(/Use Supabase Auth/i),
      'the Supabase choice belongs to its instance'
    ).not.toBeChecked();
    expect(await screen.findByTestId('file-schema.ts')).toHaveTextContent('second_tasks');

    await userEvent.setup().click(await screen.findByRole('tab', { name: 'PowerSyncAuthenticator.ts' }));
    const authenticator = await screen.findByTestId('file-PowerSyncAuthenticator.ts');
    expect(authenticator).toHaveTextContent('https://second.example.com');
    expect(authenticator).not.toHaveTextContent('https://first.example.com');
  });
});
