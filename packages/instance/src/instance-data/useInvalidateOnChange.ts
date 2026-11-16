import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

type Subscribe = (onChange: () => void) => () => void;

export interface UseInvalidateOnChangeOptions {
  /** The adapter's notification; adapters without change notifications pass nothing. */
  subscribe: Subscribe | undefined;
  instanceId: string;
  /** Builds the key of the entry to read again, from `instanceDataKeys` */
  queryKeyFor: (instanceId: string) => QueryKey;
  enabled?: boolean;
}

/** Reads a shared entry again whenever the adapter reports that its data changed outside the feature. */
export function useInvalidateOnChange({
  subscribe,
  instanceId,
  queryKeyFor,
  enabled = true
}: UseInvalidateOnChangeOptions) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!subscribe || !enabled) {
      return;
    }
    return subscribe(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeyFor(instanceId), exact: true });
    });
  }, [enabled, instanceId, queryClient, queryKeyFor, subscribe]);
}
