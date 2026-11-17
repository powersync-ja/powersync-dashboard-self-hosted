/**
 * @fileoverview The client SDK language a person last picked for an instance
 * @module client-sdk-setup/useRememberedClientSdkLanguage
 *
 * Client SDK Setup and the Write API page share it, so picking Dart in one starts the other on
 * Dart. It is a per-browser convenience in `localStorage`: storage can be missing or throw (private
 * windows, blocked site data), and then nothing is remembered.
 */

import { useState } from 'react';
import { type ClientSdkLanguage, isClientSdkLanguage } from './client-sdk-languages';

const STORAGE_KEY_PREFIX = 'powersync-dashboard:client-sdk-language:';

const storageKey = (instanceId: string) => `${STORAGE_KEY_PREFIX}${instanceId}`;

export function readRememberedClientSdkLanguage(instanceId: string): ClientSdkLanguage | undefined {
  try {
    const stored = globalThis.localStorage?.getItem(storageKey(instanceId));
    return isClientSdkLanguage(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

function writeRememberedClientSdkLanguage(instanceId: string, language: ClientSdkLanguage) {
  try {
    globalThis.localStorage?.setItem(storageKey(instanceId), language);
  } catch {
    // Remembering is a convenience; the selection still applies to this page.
  }
}

interface RememberedLanguage {
  instanceId: string;
  language: ClientSdkLanguage | undefined;
}

/**
 * The language remembered for the instance, or `undefined` when none is. Switching instance reads
 * that instance's language rather than carrying the last one over.
 */
export function useRememberedClientSdkLanguage(instanceId: string) {
  const [remembered, setRemembered] = useState<RememberedLanguage>(() => ({
    instanceId,
    language: readRememberedClientSdkLanguage(instanceId)
  }));

  const language =
    remembered.instanceId === instanceId ? remembered.language : readRememberedClientSdkLanguage(instanceId);

  const rememberLanguage = (next: ClientSdkLanguage) => {
    writeRememberedClientSdkLanguage(instanceId, next);
    setRemembered({ instanceId, language: next });
  };

  return { language, rememberLanguage };
}
