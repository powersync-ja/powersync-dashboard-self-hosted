import { Column, ColumnType, ResolvedTable, Schema } from '@powersync/common';
import type { PowerSyncDatabase } from '@powersync/web';

/** One sampled oplog row: the synced table and the row's JSON. */
interface OplogSample {
  type: string;
  data: string | null;
}

/** Column types per table, as inferred so far. */
type InferredColumns = Record<string, Record<string, ColumnType>>;

/** How many rows per table are sampled: a large oplog is not read whole, so a column none of them carry is missed. */
export const SAMPLE_ROWS_PER_TABLE = 100;

/**
 * Each synced row type once. A plain DISTINCT reads every entry of the oplog's (row_type, row_id) index;
 * stepping to the next type with MIN reads one entry per type.
 */
const ROW_TYPES_SQL = `
  WITH RECURSIVE types(type) AS (
    SELECT MIN(row_type) FROM ps_oplog
    UNION ALL
    SELECT (SELECT MIN(row_type) FROM ps_oplog WHERE row_type > types.type) FROM types WHERE types.type IS NOT NULL
  )
  SELECT type FROM types WHERE type IS NOT NULL`;

/**
 * Widens a column's type from one value: integer, then real, then text, never narrowing. The rules
 * match the hosted diagnostics client, so an inferred schema reads the same in both. Booleans arrive
 * as integers; nested JSON stays text.
 */
function widen(existing: ColumnType | undefined, value: unknown): ColumnType | undefined {
  if (value === null || value === undefined || existing === ColumnType.TEXT) {
    return existing;
  }
  if (typeof value === 'string' || typeof value === 'object') {
    return ColumnType.TEXT;
  }
  if (typeof value === 'number' && !Number.isInteger(value)) {
    return ColumnType.REAL;
  }
  return existing ?? ColumnType.INTEGER;
}

/**
 * Folds sampled rows into `into`, adding tables and widening column types as the data shows them. A
 * column only ever null in the sample is still added, as text, so DevTools can query it.
 */
export function inferColumns(samples: OplogSample[], into: InferredColumns = {}): InferredColumns {
  const nullOnly: Array<{ table: Record<string, ColumnType>; name: string }> = [];
  for (const { type, data } of samples) {
    const table = (into[type] ??= {});
    if (data === null) {
      continue;
    }
    let row: unknown;
    try {
      row = JSON.parse(data);
    } catch {
      continue;
    }
    if (!row || typeof row !== 'object') {
      continue;
    }
    for (const [name, value] of Object.entries(row)) {
      if (name === 'id') {
        continue;
      }
      const widened = widen(table[name], value);
      if (widened) {
        table[name] = widened;
      } else {
        nullOnly.push({ table, name });
      }
    }
  }
  for (const { table, name } of nullOnly) {
    table[name] ??= ColumnType.TEXT;
  }
  return into;
}

/** A stable fingerprint of the inferred tables, so an unchanged schema is not reapplied. */
export function schemaKey(tables: InferredColumns): string {
  const sorted = Object.keys(tables)
    .sort()
    .map((name) => [name, Object.entries(tables[name] ?? {}).sort(([a], [b]) => a.localeCompare(b))]);
  return JSON.stringify(sorted);
}

export function buildSchema(tables: InferredColumns): Schema {
  return new Schema(
    Object.entries(tables).map(
      ([name, columns]) =>
        new ResolvedTable({
          name,
          columns: Object.entries(columns).map(([columnName, type]) => new Column({ name: columnName, type }))
        })
    )
  );
}

/**
 * The schema the oplog implies: one table per synced row type, with the columns a sample of its rows carry.
 * Reads a bounded sample per table rather than the whole oplog, which can hold millions of rows: it runs
 * after every checkpoint, on the database DevTools reads from.
 */
export async function readInferredSchema(db: PowerSyncDatabase): Promise<{ schema: Schema; key: string }> {
  const types = await db.getAll<{ type: string }>(ROW_TYPES_SQL);
  const tables: InferredColumns = {};
  for (const { type } of types) {
    // Unordered, so the LIMIT stops the index walk; sorting by anything else would read every row of the type first.
    const samples = await db.getAll<OplogSample>(
      'SELECT row_type AS type, data FROM ps_oplog WHERE row_type = ? AND data IS NOT NULL LIMIT ?',
      [type, SAMPLE_ROWS_PER_TABLE]
    );
    inferColumns(samples, tables);
  }
  return { schema: buildSchema(tables), key: schemaKey(tables) };
}
