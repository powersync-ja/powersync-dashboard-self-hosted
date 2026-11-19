/**
 * @fileoverview The Write Backend and client SDK a person picked on the Write Endpoint page
 * @module write-path/useWritePathSelection
 */

import { DEFAULT_CLIENT_SDK_LANGUAGE } from '../client-sdk-setup/client-sdk-languages';
import { useRememberedClientSdkLanguage } from '../client-sdk-setup/useRememberedClientSdkLanguage';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { useRememberedInstanceChoice } from '../instance-data/useRememberedInstanceChoice';
import { isWriteBackend, type WriteBackend } from './write-backends';

const WRITE_BACKEND = { name: 'write-backend', isChoice: isWriteBackend };

/**
 * The Write Backend is the one remembered for the instance. Without one, an instance that uses
 * Supabase auth starts on Supabase PostgREST, and any other starts with none, so the person picks
 * deliberately. The language is the one remembered for the instance, shared with Client SDK Setup,
 * and otherwise TypeScript, as Client SDK Setup starts. The default isn't remembered until picked.
 */
export function useWritePathSelection() {
  const { instanceId, supabaseAuth } = useInstanceData();
  const { language: rememberedLanguage, rememberLanguage } = useRememberedClientSdkLanguage(instanceId);
  const { choice: rememberedWriteBackend, rememberChoice: rememberWriteBackend } = useRememberedInstanceChoice(
    WRITE_BACKEND,
    instanceId
  );

  const defaultWriteBackend: WriteBackend | undefined = supabaseAuth === true ? 'supabase-postgrest' : undefined;
  const writeBackend = rememberedWriteBackend ?? defaultWriteBackend;
  const language = rememberedLanguage ?? DEFAULT_CLIENT_SDK_LANGUAGE;

  return { writeBackend, language, selectWriteBackend: rememberWriteBackend, selectLanguage: rememberLanguage };
}
