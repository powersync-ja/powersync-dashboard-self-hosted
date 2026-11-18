/**
 * @fileoverview A choice a person last made for an instance, remembered in this browser
 * @module instance-data/useRememberedInstanceChoice
 *
 * A per-browser convenience in `localStorage`, keyed by the choice's name and the instance.
 * Storage can be missing or throw (private windows, blocked site data), and then nothing is
 * remembered. A stored value that no longer passes `isChoice` reads as nothing remembered.
 */

import { useState } from 'react';

const STORAGE_KEY_PREFIX = 'powersync-dashboard:';

export interface RememberedChoiceSpec<T extends string> {
  /** Names the choice in its storage key, such as `client-sdk-language` */
  name: string;
  isChoice: (value: unknown) => value is T;
}

const storageKey = (name: string, instanceId: string) => `${STORAGE_KEY_PREFIX}${name}:${instanceId}`;

function readRememberedChoice<T extends string>(spec: RememberedChoiceSpec<T>, instanceId: string): T | undefined {
  try {
    const stored = globalThis.localStorage?.getItem(storageKey(spec.name, instanceId));
    return spec.isChoice(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}

function writeRememberedChoice(name: string, instanceId: string, value: string) {
  try {
    globalThis.localStorage?.setItem(storageKey(name, instanceId), value);
  } catch {
    // Remembering is a convenience; the choice still applies to this page.
  }
}

interface Remembered<T> {
  instanceId: string;
  choice: T | undefined;
}

/**
 * The choice remembered for the instance, or `undefined` when none is. Switching instance reads
 * that instance's choice rather than carrying the last one over.
 */
export function useRememberedInstanceChoice<T extends string>(spec: RememberedChoiceSpec<T>, instanceId: string) {
  const [remembered, setRemembered] = useState<Remembered<T>>(() => ({
    instanceId,
    choice: readRememberedChoice(spec, instanceId)
  }));

  const choice = remembered.instanceId === instanceId ? remembered.choice : readRememberedChoice(spec, instanceId);

  const rememberChoice = (next: T) => {
    writeRememberedChoice(spec.name, instanceId, next);
    setRemembered({ instanceId, choice: next });
  };

  return { choice, rememberChoice };
}
