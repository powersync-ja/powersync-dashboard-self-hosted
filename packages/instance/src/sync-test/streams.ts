import type { SyncPlan } from '@powersync/service-sync-rules';
import { requestParameterKeysIn } from './connectionParameterKinds';

/** A Sync Stream to subscribe to, with its subscription parameters. */
export interface StreamSubscription {
  name: string;
  params: Record<string, unknown>;
}

/** A Sync Stream a client can subscribe to, with the subscription parameters its queries read. */
export interface SubscribableStream {
  name: string;
  keys: string[];
  /** Syncs without a subscription, so subscribing only matters for its subscription parameters. */
  isSubscribedByDefault: boolean;
}

/**
 * Every Sync Stream, with the subscription parameters its queries read. Null without a plan, as Sync
 * Rules have no subscriptions.
 */
export function readSubscribableStreams(plan: SyncPlan | null): SubscribableStream[] | null {
  if (!plan) {
    return null;
  }
  return plan.streams.map(({ stream, queriers }) => {
    const keys = new Set(
      queriers.flatMap((querier) =>
        querierValues(querier).flatMap((value) => requestParameterKeysIn(value, 'subscription'))
      )
    );
    return { name: stream.name, keys: [...keys], isSubscribedByDefault: stream.isSubscribedByDefault };
  });
}

type StreamQuerier = SyncPlan['streams'][number]['queriers'][number];

/** Every value a querier reads a request parameter from: its bucket's values, its subqueries and its filters. */
export function querierValues(querier: StreamQuerier) {
  return [...querier.sourceInstantiation, ...querier.lookupStages.flat(), ...querier.requestFilters];
}
