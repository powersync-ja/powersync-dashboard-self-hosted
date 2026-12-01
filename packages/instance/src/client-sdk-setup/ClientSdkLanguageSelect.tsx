/**
 * @fileoverview The client SDK select that Read Setup and Write Setup both start their steps with
 * @module client-sdk-setup/ClientSdkLanguageSelect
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
import { useId } from 'react';
import { CLIENT_SDK_LANGUAGE_CONFIGS, type ClientSdkLanguage, isClientSdkLanguage } from './client-sdk-languages';

interface ClientSdkLanguageSelectProps {
  language: ClientSdkLanguage;
  onLanguageChange: (language: ClientSdkLanguage) => void;
  className?: string;
}

export function ClientSdkLanguageSelect({ language, onLanguageChange, className }: ClientSdkLanguageSelectProps) {
  // The Connect drawer can show Read Setup over a page that also has a select, so the id must be unique.
  const selectId = useId();

  const handleValueChange = (value: string) => {
    if (isClientSdkLanguage(value)) {
      onLanguageChange(value);
    }
  };

  return (
    // Sized to its content: a horizontal Field stretches its label, which would push the select to the far edge.
    <Field orientation="horizontal" className={cn('w-auto', className)}>
      <FieldLabel htmlFor={selectId} className="text-sm font-semibold">
        Select Your App Language
      </FieldLabel>
      <Select value={language} onValueChange={handleValueChange}>
        <SelectTrigger id={selectId}>
          <SelectValue placeholder="Select language" />
        </SelectTrigger>
        {/* Popper keeps the list under the trigger; item-aligned would open it wherever the selected item sits. */}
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
