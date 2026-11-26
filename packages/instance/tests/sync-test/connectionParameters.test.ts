import { describe, expect, it } from 'vitest';
import { inferConnectionParameterKeys, toConnectionParams } from '../../src/sync-test/connectionParameters';

describe('inferConnectionParameterKeys', () => {
  it('lists the connection parameters Sync Streams read, once each, and skips subscription parameters', () => {
    const config = {
      streams: {
        config: { query: "SELECT * FROM config WHERE env = connection.parameter('environment')" },
        todos: {
          with: { mine: "SELECT id FROM lists WHERE region = connection.parameters() ->> '$.region'" },
          query: [
            "SELECT * FROM todos WHERE list_id = subscription.parameter('list_id')",
            "AND env = connection.parameter('environment')"
          ]
        }
      }
    };

    expect(inferConnectionParameterKeys(config)).toEqual(['environment', 'region']);
  });

  it('reads Sync Rules client parameters from parameter queries and gives nothing for an unreadable config', () => {
    const rules = {
      bucket_definitions: { by_page: { parameters: "SELECT request.parameters() ->> 'page' AS page", data: [] } }
    };

    expect(inferConnectionParameterKeys(rules)).toEqual(['page']);
    expect(inferConnectionParameterKeys('streams: oops')).toEqual([]);
  });
});

describe('toConnectionParams', () => {
  it('sends the keyed rows with JSON-looking values typed, and nothing when no row has a key', () => {
    const rows = [
      { id: 1, key: 'environment', value: 'production' },
      { id: 2, key: ' page ', value: '2' },
      { id: 3, key: 'beta', value: 'true' },
      { id: 4, key: '', value: 'ignored' }
    ];

    expect(toConnectionParams(rows)).toEqual({ environment: 'production', page: 2, beta: true });
    expect(toConnectionParams([{ id: 5, key: '', value: '' }])).toBeUndefined();
  });

  it('sends each value as the kind its key needs, and text that does not fit as typed', () => {
    const rows = [
      { id: 1, key: 'code', value: '42' },
      { id: 2, key: 'region', value: '"eu"' },
      { id: 3, key: 'org_id', value: '42' },
      { id: 4, key: 'closed', value: 'TRUE' },
      { id: 5, key: 'limit', value: 'many' }
    ];
    const kinds = new Map([
      ['code', 'string'],
      ['region', 'string'],
      ['org_id', 'number'],
      ['closed', 'boolean'],
      ['limit', 'number']
    ] as const);

    expect(toConnectionParams(rows, kinds)).toEqual({
      code: '42',
      region: 'eu',
      org_id: 42,
      closed: true,
      limit: 'many'
    });
  });
});
