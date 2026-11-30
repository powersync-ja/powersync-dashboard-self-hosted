/**
 * @fileoverview The two things a person does to set up writes, for the Write Backend they picked
 * @module write-path/WritePathSteps
 */

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CopyButton,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@powersync-dashboard/ui';
import buildYourOwnBackendPrompt from '@powersync/docs-content/prompts/build-your-own-backend';
import existingApiPrompt from '@powersync/docs-content/prompts/existing-api';
import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  CLIENT_SDK_LANGUAGE_CONFIGS,
  type ClientSdkLanguage,
  type ClientSdkLanguageConfig,
  getClientSdkLanguageConfig,
  isClientSdkLanguage,
  SUPABASE_AUTH_DOCS_URL
} from '../client-sdk-setup/client-sdk-languages';
import { StepNumber } from './StepNumber';
import { WritePathUploader } from './WritePathUploader';
import {
  getWriteBackendConfig,
  resolveWritePathUploader,
  type WriteBackend,
  type WriteBackendConfig,
  type WriteBackendSetupStep
} from './write-backends';

export interface WritePathPrompt {
  id: 'build-your-own-backend' | 'existing-api';
  prompt: string;
  description: string;
}

export interface WritePathStepsProps {
  writeBackend: WriteBackend | undefined;
  /** Lets Step 2 send a person to the Write Backend that works for their SDK */
  onWriteBackendChange: (writeBackend: WriteBackend) => void;
  language: ClientSdkLanguage;
  onLanguageChange: (language: ClientSdkLanguage) => void;
  /** The client URL the PowerSync Client SDK syncs from; empty when the app doesn't know it */
  clientUrl: string;
  /** App-owned card that lets a person copy a prompt for their coding agent */
  renderPrompt: (prompt: WritePathPrompt) => ReactNode;
}

const BUILD_YOUR_OWN_BACKEND: WritePathPrompt = {
  id: 'build-your-own-backend',
  prompt: buildYourOwnBackendPrompt,
  description: 'Run it in your backend repository. It builds the write endpoint the reference uploader calls.'
};

const EXISTING_API: WritePathPrompt = {
  id: 'existing-api',
  prompt: existingApiPrompt,
  description: 'Run it in your app repository. It writes the uploader for the API your backend already has.'
};

export function WritePathSteps({
  writeBackend,
  onWriteBackendChange,
  language,
  onLanguageChange,
  clientUrl,
  renderPrompt
}: WritePathStepsProps) {
  const backend = writeBackend ? getWriteBackendConfig(writeBackend) : undefined;

  return (
    // At least a screen tall, so the page never gets shorter than where it is scrolled to. Switching
    // to a Write Backend with less to show would otherwise pull the page up under the pointer.
    <div className="flex min-h-svh flex-col gap-4">
      {backend ? (
        <SetupStep setupStep={backend.setupStep} renderPrompt={renderPrompt} />
      ) : (
        <StepCard
          number={1}
          title="Set Up Your Write Endpoint"
          description="Accept uploaded mutations and apply them to your source database.">
          <ChooseHint>Choose a Write Backend above.</ChooseHint>
        </StepCard>
      )}

      <StepCard
        number={2}
        title="Connect Your Client"
        description={
          backend?.clientStepDescription ??
          'Write the uploader the SDK calls to upload queued mutations to your write endpoint.'
        }>
        <ClientStep
          writeBackend={writeBackend}
          onWriteBackendChange={onWriteBackendChange}
          language={language}
          onLanguageChange={onLanguageChange}
          clientUrl={clientUrl}
          renderPrompt={renderPrompt}
        />
      </StepCard>
    </div>
  );
}

interface SetupStepProps {
  setupStep: WriteBackendSetupStep;
  renderPrompt: (prompt: WritePathPrompt) => ReactNode;
}

function SetupStep({ setupStep, renderPrompt }: SetupStepProps) {
  const links = setupStep.links.map((link) => (
    <DocsLink key={link.href} href={link.href}>
      {link.label}
    </DocsLink>
  ));

  // A backend that already accepts uploads has nothing to set up: the header carries the links, and
  // the step stays only so Step 2 keeps the number the intro gives it.
  if (setupStep.isBackendReady) {
    return (
      <StepCard
        number={1}
        title={setupStep.title}
        description={
          <>
            {setupStep.description} {links}
          </>
        }
      />
    );
  }

  return (
    <StepCard number={1} title={setupStep.title} description={setupStep.description}>
      <div className="flex flex-wrap gap-x-4 gap-y-2">{links}</div>
      {setupStep.hasBackendPrompt && renderPrompt(BUILD_YOUR_OWN_BACKEND)}
    </StepCard>
  );
}

interface ClientStepProps {
  writeBackend: WriteBackend | undefined;
  onWriteBackendChange: (writeBackend: WriteBackend) => void;
  language: ClientSdkLanguage;
  onLanguageChange: (language: ClientSdkLanguage) => void;
  clientUrl: string;
  renderPrompt: (prompt: WritePathPrompt) => ReactNode;
}

function ClientStep({
  writeBackend,
  onWriteBackendChange,
  language,
  onLanguageChange,
  clientUrl,
  renderPrompt
}: ClientStepProps) {
  if (!writeBackend) {
    return <ChooseHint>Choose a Write Backend above.</ChooseHint>;
  }
  const backend = getWriteBackendConfig(writeBackend);
  // Each Write Backend links the docs that explain the code below: the URLs and token to fill in, or
  // what an uploader for an existing API must do.
  const uploaderDocsLink = <DocsLink href={backend.clientStepLink.href}>{backend.clientStepLink.label}</DocsLink>;
  if (backend.uploader === 'none') {
    return (
      <>
        {uploaderDocsLink}
        {renderPrompt(EXISTING_API)}
      </>
    );
  }
  const languageConfig = getClientSdkLanguageConfig(language);
  const uploader = resolveWritePathUploader(backend.uploader, languageConfig);
  const isSupabaseUploader = backend.uploader === 'supabase' && !uploader.isSupabaseFallback;

  // Supabase examples read the PowerSync URL from app config rather than from the code.
  const shouldShowClientUrl = isSupabaseUploader && clientUrl !== '';

  return (
    <div className="flex flex-col gap-3">
      {/* Only an uploader depends on the language, so the select leads the step that shows one, labelled and left-aligned like Client SDK Setup's, with the docs link across from it. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AppLanguageSelect language={language} onLanguageChange={onLanguageChange} />
        {uploaderDocsLink}
      </div>
      <AuthenticatorNote
        backend={backend}
        languageConfig={languageConfig}
        isSupabaseUploader={isSupabaseUploader}
        isSupabaseFallback={uploader.isSupabaseFallback}
        onWriteBackendChange={onWriteBackendChange}
      />
      {shouldShowClientUrl && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">PowerSync URL</span>
          <code className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{clientUrl}</code>
          <CopyButton text={clientUrl} iconOnly variant="ghost" size="sm" />
        </div>
      )}
      <WritePathUploader snippet={uploader.snippet} languageConfig={languageConfig} />
    </div>
  );
}

interface AuthenticatorNoteProps {
  backend: WriteBackendConfig;
  languageConfig: ClientSdkLanguageConfig;
  isSupabaseUploader: boolean;
  isSupabaseFallback: boolean;
  onWriteBackendChange: (writeBackend: WriteBackend) => void;
}

/** Which authenticator the uploader works with, or what to do when the SDK has no Supabase example */
function AuthenticatorNote({
  backend,
  languageConfig,
  isSupabaseUploader,
  isSupabaseFallback,
  onWriteBackendChange
}: AuthenticatorNoteProps) {
  // PostgREST has no write endpoint for the reference uploader to call, so point to the Supabase route
  // that does.
  if (isSupabaseFallback) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">
          There’s no Supabase uploader for {languageConfig.label} yet. This reference uploader works with the Supabase
          Edge Function route instead.
        </p>
        <Button variant="outline" size="sm" onClick={() => onWriteBackendChange('supabase-edge-function')}>
          Switch to Edge Function
        </Button>
      </div>
    );
  }
  if (backend.pairsWithSupabaseAuthenticator) {
    if (!languageConfig.snippets.supabaseAuthenticator) {
      return (
        <p className="text-sm text-muted-foreground">
          There’s no Supabase authenticator for {languageConfig.label} yet. Write one that returns the Supabase
          session’s access token, and pass it to the uploader in place of MyAuthenticator. Then set the write endpoint
          URL to your Edge Function. <DocsLink href={SUPABASE_AUTH_DOCS_URL}>Supabase Auth</DocsLink>
        </p>
      );
    }
    return (
      <p className="text-sm text-muted-foreground">
        Use it with the Supabase authenticator from Client SDK Setup: pass that authenticator to the uploader in place
        of MyAuthenticator, and set the write endpoint URL to your Edge Function.
      </p>
    );
  }
  return (
    <p className="text-sm text-muted-foreground">
      Uses the {isSupabaseUploader ? 'Supabase authenticator' : 'authenticator'} from Client SDK Setup. This file’s
      connect() replaces the one in your authenticator file.
    </p>
  );
}

interface AppLanguageSelectProps {
  language: ClientSdkLanguage;
  onLanguageChange: (language: ClientSdkLanguage) => void;
}

function AppLanguageSelect({ language, onLanguageChange }: AppLanguageSelectProps) {
  const handleValueChange = (value: string) => {
    if (isClientSdkLanguage(value)) {
      onLanguageChange(value);
    }
  };

  return (
    // Sized to its content (self-start, since the step is a flex column that stretches children): a
    // horizontal Field stretches its label, which would push the select to the far edge.
    <Field orientation="horizontal" className="w-auto self-start">
      <FieldLabel htmlFor="write-path-language-select">App Language</FieldLabel>
      <Select value={language} onValueChange={handleValueChange}>
        <SelectTrigger id="write-path-language-select" className="w-56">
          <SelectValue placeholder="Select language" />
        </SelectTrigger>
        <SelectContent position="popper" side="bottom">
          {CLIENT_SDK_LANGUAGE_CONFIGS.map((config) => (
            <SelectItem key={config.key} value={config.key}>
              <img src={config.icon} alt="" className="size-4" />
              {config.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

interface StepCardProps {
  number: number;
  title: string;
  description: ReactNode;
  /** Leave out for a step with nothing to do: the card is then only its header */
  children?: ReactNode;
}

function StepCard({ number, title, description, children }: StepCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <StepNumber number={number} />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children && <CardContent className="flex flex-col gap-4">{children}</CardContent>}
    </Card>
  );
}

interface ChooseHintProps {
  children: ReactNode;
}

function ChooseHint({ children }: ChooseHintProps) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

interface DocsLinkProps {
  href: string;
  children: ReactNode;
}

function DocsLink({ href, children }: DocsLinkProps) {
  return (
    <a
      className="inline-flex w-fit items-center gap-1 text-sm font-medium underline hover:text-foreground"
      href={href}
      target="_blank"
      rel="noopener noreferrer">
      {children} <ExternalLink className="size-3.5" />
    </a>
  );
}
