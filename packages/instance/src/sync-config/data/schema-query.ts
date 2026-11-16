/**
 * @fileoverview The instance's source database schema, for the Sync Config editor's autocomplete
 * @module sync-config/data/schema-query
 */

import { queryOptions, useQuery } from '@tanstack/react-query';
import type { InstanceData } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceDataKeys } from '../../instance-data/keys';

export const instanceSchemaQueryOptions = (instanceData: Pick<InstanceData, 'instanceId' | 'getSchema'>) =>
  queryOptions({
    queryKey: instanceDataKeys.schema(instanceData.instanceId),
    queryFn: ({ signal }) => instanceData.getSchema({ signal })
  });

/** Reads the source database schema while the instance can report it. */
export const useInstanceSchemaQuery = () => {
  const instanceData = useInstanceData();
  return useQuery({
    ...instanceSchemaQueryOptions(instanceData),
    enabled: instanceData.capabilities.schema.status === 'available'
  });
};
