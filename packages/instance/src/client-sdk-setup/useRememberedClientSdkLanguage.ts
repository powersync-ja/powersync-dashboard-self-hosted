/**
 * @fileoverview The client SDK language a person last picked for an instance
 * @module client-sdk-setup/useRememberedClientSdkLanguage
 *
 * Client SDK Setup and the Write Endpoint page share it, so picking Dart in one starts the other on
 * Dart.
 */

import { useRememberedInstanceChoice } from '../instance-data/useRememberedInstanceChoice';
import { isClientSdkLanguage } from './client-sdk-languages';

const CLIENT_SDK_LANGUAGE = { name: 'client-sdk-language', isChoice: isClientSdkLanguage };

/** The language remembered for the instance, or `undefined` when none is. */
export function useRememberedClientSdkLanguage(instanceId: string) {
  const { choice, rememberChoice } = useRememberedInstanceChoice(CLIENT_SDK_LANGUAGE, instanceId);
  return { language: choice, rememberLanguage: rememberChoice };
}
