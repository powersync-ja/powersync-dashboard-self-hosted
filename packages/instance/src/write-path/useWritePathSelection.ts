/**
 * @fileoverview The Write Backend and client SDK a person picked on the Write API page
 * @module write-path/useWritePathSelection
 */

import { useState } from 'react';
import type { ClientSdkLanguage } from '../client-sdk-setup/client-sdk-languages';
import { useRememberedClientSdkLanguage } from '../client-sdk-setup/useRememberedClientSdkLanguage';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import type { WriteBackend } from './write-backends';

interface WriteBackendChoice {
  /** The instance the choice was made for; it resets when the instance changes */
  instanceId: string;
  writeBackend: WriteBackend;
}

/**
 * An instance that uses Supabase auth starts on Supabase PostgREST; any other starts with no Write
 * Backend, so the person picks one deliberately. The language is the one remembered for the
 * instance, shared with Client SDK Setup, and starts empty when none is.
 */
export function useWritePathSelection() {
  const { instanceId, supabaseAuth } = useInstanceData();
  const { language, rememberLanguage } = useRememberedClientSdkLanguage(instanceId);
  const [choice, setChoice] = useState<WriteBackendChoice | null>(null);

  const defaultWriteBackend: WriteBackend | undefined = supabaseAuth === true ? 'supabase-postgrest' : undefined;
  const writeBackend = choice?.instanceId === instanceId ? choice.writeBackend : defaultWriteBackend;

  const selectWriteBackend = (next: WriteBackend) => setChoice({ instanceId, writeBackend: next });
  const selectLanguage = (next: ClientSdkLanguage) => rememberLanguage(next);

  return { writeBackend, language, selectWriteBackend, selectLanguage };
}
