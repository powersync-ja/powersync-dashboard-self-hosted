export const DEMO_SCHEMA = {
  connections: [
    {
      id: 'default',
      tag: 'default',
      schemas: [
        {
          name: 'public',
          tables: [
            {
              name: 'lists',
              columns: [
                {
                  name: 'id',
                  type: 'uuid',
                  pg_type: 'uuid'
                },
                {
                  name: 'created_at',
                  type: 'timestamp with time zone',
                  pg_type: 'timestamptz'
                },
                {
                  name: 'name',
                  type: 'text',
                  pg_type: 'text'
                },
                {
                  name: 'owner_id',
                  type: 'uuid',
                  pg_type: 'uuid'
                }
              ]
            },
            {
              name: 'todos',
              columns: [
                {
                  name: 'description',
                  type: 'text',
                  pg_type: 'text'
                },
                {
                  name: 'completed',
                  type: 'boolean',
                  pg_type: 'bool'
                },
                {
                  name: 'created_by',
                  type: 'uuid',
                  pg_type: 'uuid'
                },
                {
                  name: 'completed_by',
                  type: 'uuid',
                  pg_type: 'uuid'
                },
                {
                  name: 'list_id',
                  type: 'uuid',
                  pg_type: 'uuid'
                },
                {
                  name: 'id',
                  type: 'uuid',
                  pg_type: 'uuid'
                },
                {
                  name: 'created_at',
                  type: 'timestamp with time zone',
                  pg_type: 'timestamptz'
                },
                {
                  name: 'completed_at',
                  type: 'timestamp with time zone',
                  pg_type: 'timestamptz'
                }
              ]
            }
          ]
        }
      ]
    }
  ]
};

export const BUCKET_SCHEMA = {
  connections: [
    {
      tag: 'default',
      schemas: [
        {
          name: 'public',
          tables: [
            {
              // For parameter queries
              name: 'token_parameters',
              columns: [{ name: 'user_id', type: 'text', pg_type: 'text' }]
            },
            {
              // For bucket queries
              name: 'bucket',
              columns: []
            }
          ]
        }
      ]
    }
  ]
};
