/**
 * @fileoverview The switch between the custom and the Supabase authenticator
 * @module client-sdk-setup/SupabaseAuthToggle
 */

import { Checkbox, cn, Tooltip, TooltipContent, TooltipTrigger } from '@powersync-dashboard/ui';
import type { ReactElement } from 'react';
import type { ClientSdkLanguageConfig } from './client-sdk-languages';

interface SupabaseAuthToggleProps {
  languageConfig: ClientSdkLanguageConfig;
  isChecked: boolean;
  onCheckedChange: (isChecked: boolean) => void;
}

/**
 * SDKs without a Supabase example keep the toggle visible but disabled, so the option reads as
 * unavailable for that SDK rather than missing. A disabled checkbox can't explain itself, so a
 * tooltip says why.
 */
export function SupabaseAuthToggle({
  languageConfig,
  isChecked,
  onCheckedChange
}: SupabaseAuthToggleProps): ReactElement {
  const isDisabled = languageConfig.snippets.supabaseAuthenticator === undefined;

  const handleCheckedChange = (checked: boolean | 'indeterminate') => {
    onCheckedChange(checked === true);
  };

  const toggle = (
    <label
      htmlFor="supabase-auth-toggle"
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold leading-none',
        isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      )}>
      <span>Use Supabase Auth</span>
      <Checkbox
        id="supabase-auth-toggle"
        checked={isChecked && !isDisabled}
        disabled={isDisabled}
        onCheckedChange={handleCheckedChange}
      />
    </label>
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
