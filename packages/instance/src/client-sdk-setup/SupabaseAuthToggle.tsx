/**
 * @fileoverview The switch between the custom and the Supabase authenticator
 * @module client-sdk-setup/SupabaseAuthToggle
 */

import { Field, FieldLabel, Switch, Tooltip, TooltipContent, TooltipTrigger } from '@powersync-dashboard/ui';
import { type ReactElement, useId } from 'react';
import type { ClientSdkLanguageConfig } from './client-sdk-languages';

interface SupabaseAuthToggleProps {
  languageConfig: ClientSdkLanguageConfig;
  isChecked: boolean;
  onCheckedChange: (isChecked: boolean) => void;
}

/**
 * A switch rather than a checkbox, since it swaps the authenticator below as soon as it changes. SDKs
 * without a Supabase example keep it visible but disabled, so the option reads as unavailable for that
 * SDK rather than missing. A disabled switch can't explain itself, so a tooltip says why.
 */
export function SupabaseAuthToggle({
  languageConfig,
  isChecked,
  onCheckedChange
}: SupabaseAuthToggleProps): ReactElement {
  // The Connect drawer can show Read Setup over the page that also shows it, so the id must be unique.
  const switchId = useId();
  const isDisabled = languageConfig.snippets.supabaseAuthenticator === undefined;

  const toggle = (
    <Field orientation="horizontal" data-disabled={isDisabled} className="w-auto">
      <Switch
        id={switchId}
        checked={isChecked && !isDisabled}
        disabled={isDisabled}
        onCheckedChange={onCheckedChange}
      />
      <FieldLabel htmlFor={switchId} className="whitespace-nowrap font-normal">
        Use Supabase Auth
      </FieldLabel>
    </Field>
  );

  if (!isDisabled) {
    return toggle;
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>{toggle}</TooltipTrigger>
      <TooltipContent side="bottom">
        <p>No Supabase example is available for {languageConfig.label} yet.</p>
      </TooltipContent>
    </Tooltip>
  );
}
