import { useQuery } from '@tanstack/react-query';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { instanceSchemaQueryOptions } from './schema-query';

/**
 * The instance's source database schema, to type connection parameters by. It shares the Sync Config
 * editor's query, but reads only while `isEnabled` and only once, since reading a MongoDB schema
 * samples the database.
 */
export function useSourceSchemaQuery(isEnabled: boolean) {
  const instanceData = useInstanceData();
  return useQuery({
    ...instanceSchemaQueryOptions(instanceData),
    enabled: isEnabled && instanceData.capabilities.schema.status === 'available',
    retry: false,
    staleTime: Infinity
  });
}
