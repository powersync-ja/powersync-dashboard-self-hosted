import type { InstanceSchema } from '../../src/instance-data/InstanceData';
import { describe, expect, it } from 'vitest';
import { inferConnectionParameterKinds } from '../../src/sync-test/connectionParameterKinds';

const column = (name: string, internal_type: string, pg_type: string, sqlite_type: number) => ({
  name,
  type: internal_type,
  internal_type,
  pg_type,
  sqlite_type
});

/** Shaped like the service's Postgres schema: format_type() as the internal type, SQLite type flags. */
const schema: InstanceSchema = {
  defaultSchema: 'public',
  connections: [
    {
      tag: 'default',
      schemas: [
        {
          name: 'public',
          tables: [
            { name: 'projects', columns: [column('org_id', 'bigint', 'int8', 4)] },
            { name: 'stores', columns: [column('region', 'text', 'text', 2)] },
            { name: 'tasks', columns: [column('closed', 'boolean', 'bool', 4)] },
            { name: 'org_members', columns: [column('team_id', 'bigint', 'int8', 4)] }
          ]
        }
      ]
    }
  ]
};

describe('inferConnectionParameterKinds', () => {
  it('types each connection parameter from the column it is compared to', () => {
    const definition = `
config:
  edition: 3
streams:
  org_projects:
    query: SELECT * FROM projects WHERE org_id = connection.parameter('org_id')
  regional:
    query: SELECT * FROM stores WHERE region = connection.parameters() ->> '$.region'
  open_tasks:
    query: SELECT * FROM tasks WHERE closed = connection.parameter('closed') AND connection.parameter('beta')
  list_todos:
    query: SELECT * FROM tasks WHERE closed = subscription.parameter('closed_only')
  team_tasks:
    query: SELECT * FROM tasks WHERE auth.user_id() IN (SELECT user_id FROM org_members WHERE team_id = connection.parameter('team'))
  many_orgs:
    query: SELECT * FROM projects WHERE org_id IN connection.parameter('org_ids')
`;

    expect(Object.fromEntries(inferConnectionParameterKinds(definition, schema) ?? [])).toEqual({
      org_id: 'number',
      region: 'string',
      closed: 'boolean',
      beta: null,
      team: 'number',
      org_ids: 'json'
    });
    // While the schema loads, or when it cannot, the keys are still offered, untyped.
    expect(inferConnectionParameterKinds(definition, undefined)?.get('org_id')).toBeNull();
  });

  it('types token claims the same way, from the column each auth parameter is compared to', () => {
    const definition = `
config:
  edition: 3
streams:
  org_projects:
    query: SELECT * FROM projects WHERE org_id = auth.parameter('org_id')
  regional:
    query: SELECT * FROM stores WHERE region = connection.parameter('region')
`;

    expect(Object.fromEntries(inferConnectionParameterKinds(definition, schema, 'auth') ?? [])).toEqual({
      org_id: 'number'
    });
  });

  it('gives nothing for Sync Rules, which have no compiled plan, so the keys come from the regexes', () => {
    const definition = `
bucket_definitions:
  by_org:
    parameters: SELECT request.parameters() ->> 'org_id' AS org_id
    data:
      - SELECT * FROM projects WHERE org_id = bucket.org_id
`;

    expect(inferConnectionParameterKinds(definition, schema)).toBeNull();
  });
});
