import type { InstanceSchema } from '../instance-data/InstanceData';
import {
  PrecompiledSyncConfig,
  SqlSyncRules,
  StaticSchema,
  TYPE_INTEGER,
  TYPE_REAL,
  TYPE_TEXT,
  type ColumnDefinition,
  type ConnectionParameterSource,
  type ParameterValue,
  type SyncPlan,
  type TableProcessor
} from '@powersync/service-sync-rules';

/** The kind of value a connection parameter must hold for the comparison it feeds to match a row. */
export type ConnectionParameterKind = 'string' | 'number' | 'boolean' | 'json';

/** Each key a Sync Config reads, with its kind, or null when nothing it is compared to says. */
export type ConnectionParameterKinds = ReadonlyMap<string, ConnectionParameterKind | null>;

/** Where a parameter lands: one partition key of a bucket source or of a parameter lookup. */
interface ComparisonTarget {
  table: TableProcessor;
  index: number;
}

/** Postgres reports booleans as integers to SQLite, so only the original type tells them apart. */
const BOOLEAN_TYPE = /^bool(ean)?$/i;

/**
 * The connection parameters a Sync Streams config reads, or with `request` set to `auth` the token
 * claims, each typed by the source column it is compared to, from the plan the service would compile. Null when there is no plan to read: Sync
 * Rules and alpha Sync Streams (edition 1 and 2), or YAML that does not parse. A stream this parser
 * version rejects is left out of the plan, so callers still add the keys `inferConnectionParameterKeys`
 * finds. A key stays untyped when it only filters, sits inside an expression, its column is missing
 * from `schema` or holds more than one type, or two comparisons disagree.
 */
export function inferConnectionParameterKinds(
  definition: string | undefined,
  schema: InstanceSchema | undefined,
  request: ConnectionParameterSource = 'connection'
): ConnectionParameterKinds | null {
  const defaultSchema = schema?.defaultSchema ?? 'public';
  const plan = compileSyncPlan(definition, defaultSchema);
  if (!plan) {
    return null;
  }

  const keysIn = (expr: unknown) => requestParameterKeysIn(expr, request);
  const sourceSchema = schema ? new StaticSchema(schema.connections) : null;
  const found = new Map<string, Set<ConnectionParameterKind | null>>();
  const note = (rawKey: string, kind: ConnectionParameterKind | null) => {
    // The client sends a JSON path's first segment, an object when the path goes deeper.
    const segments = parameterKeySegments(rawKey);
    const key = segments[0];
    if (!key) {
      return;
    }
    const kinds = found.get(key) ?? new Set();
    kinds.add(segments.length > 1 ? 'json' : kind);
    found.set(key, kinds);
  };

  const columnKind = ({ table, index }: ComparisonTarget): ConnectionParameterKind | null => {
    const expr = table.parameters[index]?.expr;
    if (!sourceSchema || expr?.type !== 'data' || !('column' in expr.source)) {
      return null;
    }
    const { column } = expr.source;
    const columns = sourceSchema
      .getTables(table.sourceTable.toTablePattern(defaultSchema))
      .flatMap((sourceTable) => sourceTable.getColumn(column) ?? []);
    return singleKind(columns.map(valueKind));
  };

  const visit = (value: ParameterValue, targets: ComparisonTarget[]) => {
    if (value.type === 'request') {
      const key = requestParameterKey(value.expr, request);
      if (key !== null) {
        note(key, singleKind(targets.map(columnKind)));
      } else {
        keysIn(value.expr).forEach((nested) => note(nested, null));
      }
    } else if (value.type === 'intersection') {
      value.values.forEach((inner) => visit(inner, targets));
    } else if (value.lookup.type === 'parameter') {
      const lookup = value.lookup;
      lookup.instantiation.forEach((inner, index) => visit(inner, [{ table: lookup.lookup, index }]));
    } else {
      // `column IN connection.parameter('ids')` expands the parameter with json_each, so the client sends an array.
      value.lookup.functionInputs.flatMap(keysIn).forEach((key) => note(key, 'json'));
    }
  };

  for (const { queriers } of plan.streams) {
    for (const querier of queriers) {
      querier.sourceInstantiation.forEach((value, index) =>
        visit(
          value,
          querier.bucket.sources.map((table) => ({ table, index }))
        )
      );
      querier.requestFilters.flatMap(keysIn).forEach((key) => note(key, null));
      // A lookup that only gates the querier, such as `auth.user_id() IN (SELECT ...)`, feeds no bucket parameter.
      querier.lookupStages.flat().forEach((lookup) => visit({ type: 'lookup', lookup, resultIndex: 0 }, []));
    }
  }

  return new Map([...found].map(([key, kinds]) => [key, singleKind([...kinds])]));
}

/** The plan the service would compile from a Sync Config: null for Sync Rules, alpha Sync Streams and YAML that does not parse. */
export function compileSyncPlan(definition: string | undefined, defaultSchema = 'public'): SyncPlan | null {
  if (!definition) {
    return null;
  }
  try {
    const { config } = SqlSyncRules.fromYaml(definition, { defaultSchema, throwOnError: false });
    return config instanceof PrecompiledSyncConfig ? config.plan : null;
  } catch {
    return null;
  }
}

/** The one kind the comparisons agree on, ignoring those that say nothing; null when none do or two disagree. */
function singleKind(kinds: Array<ConnectionParameterKind | null>): ConnectionParameterKind | null {
  const known = new Set(kinds.filter((kind) => kind !== null));
  return known.size === 1 ? ([...known][0] ?? null) : null;
}

/** What a client must send to equal a column's value once synced: text for text, a number for numbers. */
function valueKind(column: ColumnDefinition): ConnectionParameterKind | null {
  if (column.originalType && BOOLEAN_TYPE.test(column.originalType)) {
    return 'boolean';
  }
  const isText = (column.type.typeFlags & TYPE_TEXT) !== 0;
  const isNumber = (column.type.typeFlags & (TYPE_INTEGER | TYPE_REAL)) !== 0;
  // A MongoDB field can hold numbers in some documents and text in others, so either could match.
  if (isText === isNumber) {
    return null;
  }
  return isText ? 'string' : 'number';
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A parameter key as its segments: `->> '$.org.id'` reads a JSON path, `->> 'org'` one key. */
export function parameterKeySegments(rawKey: string): string[] {
  return rawKey.startsWith('$.') ? rawKey.slice(2).split('.') : [rawKey];
}

/**
 * The key of `connection.parameter('key')` or `subscription.parameter('key')`, which is also what
 * `connection.parameters() ->> 'key'` and its subscription twin compile to.
 */
export function requestParameterKey(expr: unknown, request: ConnectionParameterSource): string | null {
  if (!isRecord(expr) || expr.type !== 'function' || expr.function !== '->>' || !Array.isArray(expr.parameters)) {
    return null;
  }
  const [source, key]: unknown[] = expr.parameters;
  const isRequest = isRecord(source) && isRecord(source.source) && source.source.request === request;
  return isRequest && isRecord(key) && key.type === 'lit_string' && typeof key.value === 'string' ? key.value : null;
}

/** Every key of one request source read anywhere inside a plan value, such as a filter or a lookup. */
export function requestParameterKeysIn(expr: unknown, request: ConnectionParameterSource): string[] {
  const key = requestParameterKey(expr, request);
  if (key !== null) {
    return [key];
  }
  if (Array.isArray(expr)) {
    return expr.flatMap((item) => requestParameterKeysIn(item, request));
  }
  return isRecord(expr) ? Object.values(expr).flatMap((value) => requestParameterKeysIn(value, request)) : [];
}
