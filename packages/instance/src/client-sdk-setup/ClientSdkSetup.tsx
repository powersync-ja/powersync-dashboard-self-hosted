/**
 * @fileoverview Client SDK setup: the generated schema and authenticator for a chosen SDK
 * @module client-sdk-setup/ClientSdkSetup
 */

import {
  cn,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@powersync-dashboard/ui';
import { ExternalLink } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import {
  AUTHENTICATOR_DOCS_URL,
  CLIENT_SCHEMA_DOCS_URL,
  CLIENT_SDK_LANGUAGE_CONFIGS,
  type ClientSdkLanguage,
  type ClientSdkLanguageConfig,
  DEFAULT_CLIENT_SDK_LANGUAGE,
  getClientSdkLanguageConfig,
  isClientSdkLanguage,
  LIVE_QUERIES_DOCS_URL,
  SUPABASE_AUTH_DOCS_URL,
  SYNC_STREAMS_CLIENT_USAGE_DOCS_URL
} from './client-sdk-languages';
import { buildClientSdkSetupFiles, type ClientSdkSetupFile } from './client-sdk-setup-files';
import { ClientSdkSetupFilesViewer } from './ClientSdkSetupFilesViewer';
import { ClientSdkSetupFilesViewerSkeleton } from './ClientSdkSetupFilesViewerSkeleton';
import { ClientSdkStepStatus } from './ClientSdkStepStatus';
import { useClientConnectionSnippetQuery } from './data/client-connection-snippet-query';
import { SupabaseAuthToggle } from './SupabaseAuthToggle';
import { useClientSchema } from './useClientSchema';
import { useRememberedClientSdkLanguage } from './useRememberedClientSdkLanguage';

export interface ClientSdkSetupProps {
  /** The SDK selected first. Defaults to TypeScript. */
  initialLanguage?: ClientSdkLanguage;
  /** Reports a new selection, so the app can mirror it into its URL or analytics */
  onLanguageChange?: (language: ClientSdkLanguage) => void;
  /** App-owned control beside the SDK select, such as a docs link that follows the selection */
  renderLanguageAction?: (language: ClientSdkLanguageConfig) => ReactNode;
  /** App-owned content under the files, given the files ready to copy */
  renderFilesFooter?: (setup: { files: ClientSdkSetupFile[]; language: ClientSdkLanguageConfig }) => ReactNode;
  /** Stretch the files viewer to the height the page leaves, like the Sync Config editor */
  shouldFillHeight?: boolean;
  /**
   * App-owned links for the next steps under the files: where to get a development token, and the
   * page that adds uploads. Leave out to show no next steps.
   */
  nextStepLinks?: ClientSdkNextStepLinks;
}

/** A link in the next steps: the app renders `label` with `className`, so its links match the copy around them. */
export interface ClientSdkNextStepLink {
  label: string;
  className: string;
}

export interface ClientSdkNextStepLinks {
  /** A link to a development token, such as Cloud's Connect drawer or the docs */
  renderDevelopmentTokenLink: (link: ClientSdkNextStepLink) => ReactNode;
  /** A link to the Write Setup page */
  renderWriteSetupLink: (link: ClientSdkNextStepLink) => ReactNode;
}

interface SupabaseChoice {
  /** The instance and auth setup the choice was made for; it resets when either changes */
  key: string;
  isChecked: boolean;
}

/**
 * Lets a person pick their client SDK and copy the schema generated from the instance's deployed
 * sync config and an authenticator filled with the instance's client URL. The Write Path adds the
 * uploader.
 */
export function ClientSdkSetup({
  initialLanguage,
  onLanguageChange,
  renderLanguageAction,
  renderFilesFooter,
  shouldFillHeight = false,
  nextStepLinks
}: ClientSdkSetupProps) {
  const { instanceId, supabaseAuth } = useInstanceData();
  const syncConfigFormat = useSyncConfigFormat();
  const { language: rememberedLanguage, rememberLanguage } = useRememberedClientSdkLanguage(instanceId);
  // A language the app passes in (from its URL) wins over the one remembered for the instance.
  const [selectedLanguage, setSelectedLanguage] = useState<ClientSdkLanguage>(
    initialLanguage ?? rememberedLanguage ?? DEFAULT_CLIENT_SDK_LANGUAGE
  );
  const [supabaseChoice, setSupabaseChoice] = useState<SupabaseChoice | null>(null);
  const languageConfig = getClientSdkLanguageConfig(selectedLanguage);
  const term = syncConfigTerm(syncConfigFormat);

  // Instances that use Supabase auth start on its authenticator; ones that don't hide it, and an app
  // that doesn't know offers it switched off.
  const isSupabaseOffered = supabaseAuth !== false;
  const supabaseChoiceKey = `${instanceId}:${String(supabaseAuth)}`;
  const isSupabaseChosen = supabaseChoice?.key === supabaseChoiceKey ? supabaseChoice.isChecked : supabaseAuth === true;
  const supabaseAuthenticator =
    isSupabaseOffered && isSupabaseChosen ? languageConfig.snippets.supabaseAuthenticator : undefined;
  const authenticator = supabaseAuthenticator ?? languageConfig.snippets.customAuthenticator;

  const clientSchema = useClientSchema(languageConfig.schemaGeneratorKey);
  const authenticatorQuery = useClientConnectionSnippetQuery(authenticator);

  const files = buildClientSdkSetupFiles({
    schema:
      clientSchema.status === 'ready' ? { code: clientSchema.schema, fileName: clientSchema.fileName } : undefined,
    connection: authenticatorQuery.data,
    languageConfig
  });
  const isLoadingFirstFile = files.length === 0 && (authenticatorQuery.isPending || clientSchema.status === 'loading');

  const handleLanguageChange = (value: string) => {
    if (isClientSdkLanguage(value)) {
      setSelectedLanguage(value);
      rememberLanguage(value);
      onLanguageChange?.(value);
    }
  };

  const handleSupabaseChange = (isChecked: boolean) => {
    setSupabaseChoice({ key: supabaseChoiceKey, isChecked });
  };

  return (
    // Filling the page, it keeps the Sync Config editor's extra space under the viewer.
    <div className={cn('flex flex-col gap-4', shouldFillHeight && 'flex-1 pb-6')}>
      <div className="flex items-center justify-between gap-4">
        {/* Sized to its content: a horizontal Field stretches its label, which would push the select to the far edge. */}
        <Field orientation="horizontal" className="w-auto">
          <FieldLabel htmlFor="client-sdk-language-select" className="text-sm font-semibold">
            Select Your App Language
          </FieldLabel>
          <Select value={selectedLanguage} onValueChange={handleLanguageChange}>
            <SelectTrigger id="client-sdk-language-select">
              <SelectValue placeholder="Select language" />
            </SelectTrigger>
            {/* Popper keeps the list under the trigger; item-aligned would open it wherever the selected item sits. */}
            <SelectContent position="popper" side="bottom">
              {CLIENT_SDK_LANGUAGE_CONFIGS.map((language) => (
                <SelectItem key={language.key} value={language.key}>
                  <img src={language.icon} alt="" className="size-4" />
                  {language.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {renderLanguageAction?.(languageConfig)}
      </div>

      {isSupabaseOffered && (
        <SupabaseAuthToggle
          languageConfig={languageConfig}
          isChecked={isSupabaseChosen}
          onCheckedChange={handleSupabaseChange}
        />
      )}

      <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
        <li>
          Copy the generated schema into your app. It defines your client-side SQLite database, based on your {term}.{' '}
          <DocsLink href={CLIENT_SCHEMA_DOCS_URL} />
          <ClientSdkStepStatus status={clientSchema} loadingText="Generating" errorText="Unable to Generate" />
        </li>
        <li>
          Copy the authenticator into your app. It gives the PowerSync Client SDK a token, so your app can download
          data. {/* Explains the authenticator rather than repeating the code below. Supabase has its own page. */}
          <DocsLink href={supabaseAuthenticator ? SUPABASE_AUTH_DOCS_URL : AUTHENTICATOR_DOCS_URL} />
          {authenticatorQuery.isError && (
            <ClientSdkStepStatus
              status={{ status: 'error', message: 'The code example could not be loaded.' }}
              errorText="Unable to Load"
            />
          )}
        </li>
      </ol>

      {files.length > 0 && (
        <ClientSdkSetupFilesViewer
          files={files}
          defaultFileId={clientSchema.status === 'ready' ? 'schema' : 'authenticator'}
          height={shouldFillHeight ? 'fill' : 'content'}
        />
      )}
      {isLoadingFirstFile && <ClientSdkSetupFilesViewerSkeleton shouldFillHeight={shouldFillHeight} />}

      {nextStepLinks && (
        <NextSteps
          links={nextStepLinks}
          isSupabaseAuthenticator={supabaseAuthenticator !== undefined}
          hasSyncStreams={syncConfigFormat === 'sync-streams'}
        />
      )}

      {files.length > 0 && renderFilesFooter?.({ files, language: languageConfig })}
    </div>
  );
}

const NEXT_STEP_LINK_CLASS_NAME = 'underline hover:text-foreground';

interface NextStepsProps {
  links: ClientSdkNextStepLinks;
  /** The Supabase authenticator returns the Supabase session's token, so there's no token to get first. */
  isSupabaseAuthenticator: boolean;
  /** Sync Rules sync everything without subscriptions; only Sync Streams that don't auto-subscribe need one. */
  hasSyncStreams: boolean;
}

/**
 * What to do once the files are in the app: get a token, subscribe to streams, read the synced data with
 * live queries, and add uploads. The authenticator connects for downloads only, and an app that writes to
 * its local database without an uploader stops receiving synced data, so this points to the uploader
 * before the person finds out the hard way.
 */
function NextSteps({ links, isSupabaseAuthenticator, hasSyncStreams }: NextStepsProps) {
  // The drawer can show this over the page that also shows it, so the heading id must be unique.
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-1 text-sm text-muted-foreground">
      <h2 id={titleId} className="font-semibold text-foreground">
        Next Steps
      </h2>
      {!isSupabaseAuthenticator && (
        <p>
          To start, have the authenticator return a{' '}
          {links.renderDevelopmentTokenLink({ label: 'development token', className: NEXT_STEP_LINK_CLASS_NAME })}. For
          production, return a token from your auth provider.
        </p>
      )}
      <ul className="list-disc list-inside space-y-1">
        {hasSyncStreams && (
          <li>
            <NextStepDocsLink href={SYNC_STREAMS_CLIENT_USAGE_DOCS_URL}>Subscribe to the Sync Streams</NextStepDocsLink>{' '}
            your app needs. You can skip this for streams that auto-subscribe.
          </li>
        )}
        <li>
          Build a reactive UI with <NextStepDocsLink href={LIVE_QUERIES_DOCS_URL}>live queries</NextStepDocsLink>, which
          update in real time as local or synced data changes.
        </li>
        <li>
          Before your app writes data, add a mutation uploader on the{' '}
          {links.renderWriteSetupLink({ label: 'Write Setup', className: NEXT_STEP_LINK_CLASS_NAME })} page. Otherwise,
          synced data stops updating once your app writes.
        </li>
      </ul>
    </section>
  );
}

interface NextStepDocsLinkProps {
  href: string;
  children: ReactNode;
}

function NextStepDocsLink({ href, children }: NextStepDocsLinkProps) {
  return (
    <a className={NEXT_STEP_LINK_CLASS_NAME} href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

interface DocsLinkProps {
  href: string;
}

function DocsLink({ href }: DocsLinkProps) {
  return (
    <a
      className="underline cursor-pointer hover:text-foreground inline-flex items-center gap-1"
      href={href}
      target="_blank"
      rel="noopener noreferrer">
      Learn more <ExternalLink className="size-3.5" />
    </a>
  );
}
