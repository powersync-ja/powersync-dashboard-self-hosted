/**
 * @fileoverview The switch between the generic and the Supabase backend connector
 * @module client-sdk-setup/SupabaseConnectorToggle
 */

import { Checkbox, cn, Tooltip, TooltipContent, TooltipTrigger } from '@powersync-dashboard/ui';
import type { ReactElement } from 'react';
import type { ClientSdkLanguageConfig } from './client-sdk-languages';

interface SupabaseConnectorToggleProps {
  languageConfig: ClientSdkLanguageConfig;
  isChecked: boolean;
  onCheckedChange: (isChecked: boolean) => void;
}

/**
 * SDKs without a Supabase connector keep the toggle visible but disabled, so the option reads as
 * unavailable for that SDK rather than missing. A disabled checkbox can't explain itself, so a
 * tooltip says why.
 */
export function SupabaseConnectorToggle({
  languageConfig,
  isChecked,
  onCheckedChange
}: SupabaseConnectorToggleProps): ReactElement {
  const isDisabled = languageConfig.supabaseSnippet === undefined;

  const handleCheckedChange = (checked: boolean | 'indeterminate') => {
    onCheckedChange(checked === true);
  };

  const toggle = (
    <label
      htmlFor="supabase-connector-toggle"
      className={cn(
        'inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold leading-none',
        isDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      )}>
      <span>Use Supabase Connector</span>
      <Checkbox
        id="supabase-connector-toggle"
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
        <p>No Supabase connector is available for {languageConfig.label} yet.</p>
      </TooltipContent>
    </Tooltip>
  );
}
