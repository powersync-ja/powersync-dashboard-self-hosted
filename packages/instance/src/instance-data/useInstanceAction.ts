/**
 * @fileoverview Running an action against an instance as a React Query mutation
 * @module instance-data/useInstanceAction
 *
 * Whether an action is still running lives in the mutation cache rather than in the component that
 * started it, so leaving the page and coming back while it runs still shows it, and still blocks
 * starting it a second time.
 */

import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query';
import { useInstanceData } from './InstanceDataProvider';
import { type InstanceAction, instanceDataKeys } from './keys';

export interface InstanceActionState<TVariables, TResult> {
  /** Whether the action is running for the instance shown, as of the last render */
  isRunning: boolean;
  /** Whether the action is running for the instance shown right now, for guards inside callbacks */
  isRunningNow: () => boolean;
  /** Runs the action for the instance shown. */
  run: (variables: TVariables) => Promise<TResult>;
}

/**
 * Runs `mutationFn` under `instanceDataKeys.action(instanceId, action)`. `mutationFn` should
 * report failures in its result rather than throw, since a mutation's error isn't shown anywhere.
 */
export function useInstanceAction<TVariables, TResult>(
  action: InstanceAction,
  mutationFn: (variables: TVariables) => Promise<TResult>
): InstanceActionState<TVariables, TResult> {
  const { instanceId } = useInstanceData();
  const queryClient = useQueryClient();
  const mutationKey = instanceDataKeys.action(instanceId, action);
  const { mutateAsync } = useMutation({ mutationKey, mutationFn });

  return {
    isRunning: useIsMutating({ mutationKey }) > 0,
    isRunningNow: () => queryClient.isMutating({ mutationKey }) > 0,
    run: mutateAsync
  };
}
