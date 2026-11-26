import type { StreamDefinition } from '@powersync/diagnostics/agent';
import { compileSyncPlan } from './connectionParameterKinds';
import { readSubscribableStreams } from './streams';

/**
 * The Sync Streams in a Sync Config, each with the subscription parameters its queries read, for the
 * DevTools Streams tab to suggest. Undefined for Sync Rules, which have no streams to subscribe to.
 */
export function readStreamDefinitions(definition: string | undefined): StreamDefinition[] | undefined {
  return readSubscribableStreams(compileSyncPlan(definition))?.map(({ name, keys }) => ({ name, parameters: keys }));
}
