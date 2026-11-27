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
import { type ReactNode, useState } from 'react';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import {
  CLIENT_CONNECTION_DOCS_URL,
  CLIENT_SCHEMA_DOCS_URL,
  CLIENT_SDK_LANGUAGE_CONFIGS,
  type ClientSdkLanguage,
  type ClientSdkLanguageConfig,
  DEFAULT_CLIENT_SDK_LANGUAGE,
  getClientSdkLanguageConfig,
  isClientSdkLanguage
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
}

interface SupabaseChoice {
  /** The instance and auth setup the choice was made for; it resets when either changes */
  key: string;
  isChecked: boolean;
}

/**
 * Lets a person pick their client SDK and copy the schema generated from the instance's deployed
 * sync config and an authenticator filled with the instance's client URL. The authenticator connects
 * for downloads only; the Write Path adds uploads.
 */
export function ClientSdkSetup({
  initialLanguage,
  onLanguageChange,
  renderLanguageAction,
  renderFilesFooter,
  shouldFillHeight = false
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
          Generated schema for the client-side SQLite database, based on your {term}.{' '}
          <DocsLink href={CLIENT_SCHEMA_DOCS_URL} />
          <ClientSdkStepStatus status={clientSchema} loadingText="Generating" errorText="Unable to Generate" />
        </li>
        <li>
          Authenticator, which gives the PowerSync Client SDK a token so it can download data.{' '}
          {/* The examples page has a section per auth setup, so the link follows the toggle. */}
          <DocsLink href={`${CLIENT_CONNECTION_DOCS_URL}#${supabaseAuthenticator ? 'supabase' : 'custom-backend'}`} />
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

      {files.length > 0 && renderFilesFooter?.({ files, language: languageConfig })}
    </div>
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
