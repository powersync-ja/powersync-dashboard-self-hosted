import { ColumnType } from '@powersync/common';
import type { PowerSyncDatabase } from '@powersync/web';
import { describe, expect, it, vi } from 'vitest';
import {
  inferColumns,
  readInferredSchema,
  SAMPLE_ROWS_PER_TABLE,
  schemaKey
} from '../../src/sync-test/database/inferSchema';

describe('inferColumns', () => {
  it('types columns from the sampled rows, only ever widens them, and keeps columns only seen null as text', () => {
    const tables = inferColumns([
      { type: 'todos', data: JSON.stringify({ id: '1', count: 1, score: 2, title: 'a', done: true, tags: ['x'] }) },
      { type: 'todos', data: JSON.stringify({ id: '2', count: 1.5, score: 'n/a', title: null, due: null }) },
      { type: 'todos', data: JSON.stringify({ id: '3', due: 7, deleted_at: null }) },
      { type: 'lists', data: null }
    ]);

    expect(tables).toEqual({
      todos: {
        count: ColumnType.REAL,
        score: ColumnType.TEXT,
        title: ColumnType.TEXT,
        done: ColumnType.INTEGER,
        tags: ColumnType.TEXT,
        due: ColumnType.INTEGER,
        deleted_at: ColumnType.TEXT
      },
      lists: {}
    });
  });
});

describe('schemaKey', () => {
  it('gives the same key regardless of insertion order', () => {
    const a = inferColumns([
      { type: 'b', data: '{"y":1,"x":"s"}' },
      { type: 'a', data: '{"z":1}' }
    ]);
    const b = inferColumns([
      { type: 'a', data: '{"z":1}' },
      { type: 'b', data: '{"x":"s","y":1}' }
    ]);

    expect(schemaKey(a)).toBe(schemaKey(b));
  });
});

describe('readInferredSchema', () => {
  it('samples a bounded number of rows per table instead of reading the whole oplog', async () => {
    const getAll = vi.fn(async (_sql: string, params?: unknown[]) => {
      if (!params) {
        return [{ type: 'lists' }, { type: 'todos' }];
      }
      return [{ type: params[0], data: JSON.stringify({ id: '1', name: 'x' }) }];
    });
    const db = { getAll } as unknown as PowerSyncDatabase;

    const { schema, key } = await readInferredSchema(db);

    expect(getAll).toHaveBeenCalledTimes(3);
    expect(getAll.mock.calls[1]![1]).toEqual(['lists', SAMPLE_ROWS_PER_TABLE]);
    expect(schema.tables.map((table) => table.name)).toEqual(['lists', 'todos']);
    expect(key).toBe(schemaKey({ lists: { name: ColumnType.TEXT }, todos: { name: ColumnType.TEXT } }));
  });
});
