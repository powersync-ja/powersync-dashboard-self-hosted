/**
 * @fileoverview The two steps that set up writes, for the Write Backend a person picked
 * @module write-path/WritePathSteps
 *
 * Laid out like Read Setup: the SDK select, the numbered steps with a docs link each, then the code
 * or prompt to copy. The docs own the explanation; each step only says what to do.
 */

import { Button, CopyButton } from '@powersync-dashboard/ui';
import buildYourOwnBackendPrompt from '@powersync/docs-content/prompts/build-your-own-backend';
import existingApiPrompt from '@powersync/docs-content/prompts/existing-api';
import type { ReactNode } from 'react';
import {
  type ClientSdkLanguage,
  type ClientSdkLanguageConfig,
  getClientSdkLanguageConfig,
  SUPABASE_AUTH_DOCS_URL
} from '../client-sdk-setup/client-sdk-languages';
import { ClientSdkLanguageSelect } from '../client-sdk-setup/ClientSdkLanguageSelect';
import { LearnMoreLink } from '../client-sdk-setup/LearnMoreLink';
import { SetupSteps } from '../client-sdk-setup/SetupSteps';
import { WritePathUploader } from './WritePathUploader';
import {
  getWriteBackendConfig,
  resolveWritePathUploader,
  type WriteBackend,
  type WriteBackendConfig,
  type WriteBackendStep,
  type WritePathUploaderChoice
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

export function WritePathSteps({ writeBackend, ...props }: WritePathStepsProps) {
  return (
    // Fills the rest of the window, so the uploader ends where the Read Setup and Sync Config editors do. On a
    // short window it's at least the window below the header (up to 40rem), so scrolling past the backend
    // choices leaves the steps and uploader filling the window. The floor also stops the page shrinking under
    // the pointer when a Write Backend with less to show is picked.
    <div className="flex min-h-[min(calc(100svh-var(--header-height)-3rem),40rem)] flex-1 flex-col gap-4">
      {writeBackend && <BackendSteps backend={getWriteBackendConfig(writeBackend)} {...props} />}
    </div>
  );
}

interface BackendStepsProps extends Omit<WritePathStepsProps, 'writeBackend'> {
  backend: WriteBackendConfig;
}

function BackendSteps({
  backend,
  onWriteBackendChange,
  language,
  onLanguageChange,
  clientUrl,
  renderPrompt
}: BackendStepsProps) {
  const languageConfig = getClientSdkLanguageConfig(language);
  const uploader = backend.uploader === 'none' ? undefined : resolveWritePathUploader(backend.uploader, languageConfig);
  const clientStep = resolveClientStep(backend, languageConfig, uploader);
  // Supabase examples read the PowerSync URL from app config rather than from the code.
  const shouldShowClientUrl = backend.uploader === 'supabase' && !uploader?.isSupabaseFallback && clientUrl !== '';

  return (
    <>
      {/* Only an uploader depends on the language; a prompt works in any. */}
      {uploader && (
        <ClientSdkLanguageSelect language={language} onLanguageChange={onLanguageChange} className="self-start" />
      )}

      <SetupSteps>
        <Step step={backend.setupStep} />
        <Step step={clientStep} />
      </SetupSteps>

      {uploader?.isSupabaseFallback && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => onWriteBackendChange('supabase-edge-function')}>
          Switch to Edge Function
        </Button>
      )}
      {backend.setupStep.hasBackendPrompt && renderPrompt(BUILD_YOUR_OWN_BACKEND)}
      {!uploader && renderPrompt(EXISTING_API)}
      {shouldShowClientUrl && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-semibold">PowerSync URL</span>
          <code className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">{clientUrl}</code>
          <CopyButton text={clientUrl} iconOnly variant="ghost" size="sm" />
        </div>
      )}
      {uploader && <WritePathUploader snippet={uploader.snippet} languageConfig={languageConfig} />}
    </>
  );
}

/** Step 2 as the chosen SDK allows it: some SDKs have no Supabase uploader or authenticator yet. */
function resolveClientStep(
  backend: WriteBackendConfig,
  languageConfig: ClientSdkLanguageConfig,
  uploader: WritePathUploaderChoice | undefined
): WriteBackendStep {
  // PostgREST has no write endpoint for the reference uploader to call, so point to the Supabase
  // option that does.
  if (uploader?.isSupabaseFallback) {
    return {
      text: `There’s no Supabase uploader for ${languageConfig.label} yet. The reference uploader below works with the Supabase Edge Function option instead.`,
      docsUrl: getWriteBackendConfig('supabase-edge-function').clientStep.docsUrl
    };
  }
  if (backend.pairsWithSupabaseAuthenticator && !languageConfig.snippets.supabaseAuthenticator) {
    return {
      text: `Copy the uploader into your app. There’s no Supabase authenticator for ${languageConfig.label} yet, so write one that returns the Supabase session’s access token and pass it to the uploader. Then set the write endpoint URL to your Edge Function.`,
      docsUrl: SUPABASE_AUTH_DOCS_URL
    };
  }
  return backend.clientStep;
}

interface StepProps {
  step: WriteBackendStep;
}

function Step({ step }: StepProps) {
  return (
    <li>
      {step.text} <LearnMoreLink href={step.docsUrl} />
    </li>
  );
}
