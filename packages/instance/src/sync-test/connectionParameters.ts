import {
  isRecord,
  parameterKeySegments,
  type ConnectionParameterKind,
  type ConnectionParameterKinds
} from './connectionParameterKinds';

/**
 * The connection parameters a diagnostics client sends when it connects. Sync Streams read them
 * through `connection.parameter('key')` or `connection.parameters() ->> 'key'`, Sync Rules through
 * `request.parameters() ->> 'key'`, so the deployed Sync Config says which keys are worth offering.
 * Subscription parameters are not included: a client sends those per stream subscription, not on
 * connect, and DevTools' Streams tab takes them. Sync Streams that compile get their keys and kinds
 * from `inferConnectionParameterKinds` instead; these regexes cover Sync Rules and alpha streams.
 */

/** One parameter the user added: its key, the value as typed, and an id that keeps the row stable while editing. */
export interface ConnectionParameter {
  id: number;
  key: string;
  value: string;
}

const KEY_PATTERNS = [
  /connection\.parameter\(\s*'([^']+)'\s*\)/g,
  /connection\.parameters\(\)\s*->>\s*'([^']+)'/g,
  /request\.parameters\(\)\s*->>\s*'([^']+)'/g
];

/** Every string under `value`: a query is a string, a list of strings, or a map of them under `with`. */
function collectStrings(value: unknown, into: string[] = []): string[] {
  if (typeof value === 'string') {
    into.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, into));
  } else if (isRecord(value)) {
    Object.values(value).forEach((item) => collectStrings(item, into));
  }
  return into;
}

/**
 * Every query in a parsed Sync Config as one text to search: its streams with their own and the
 * config's shared `with` queries, or its bucket definitions.
 */
export function readConfigSql(parsedConfig: unknown): string {
  return isRecord(parsedConfig)
    ? collectStrings([parsedConfig.with, parsedConfig.streams, parsedConfig.bucket_definitions]).join('\n')
    : '';
}

/** The keys the config reads, in the order it first mentions them, each once. Nothing readable gives none. */
export function inferConnectionParameterKeys(parsedConfig: unknown): string[] {
  const sql = readConfigSql(parsedConfig);
  const keys = new Set<string>();
  for (const pattern of KEY_PATTERNS) {
    for (const match of sql.matchAll(pattern)) {
      // `->> '$.org.id'` is a JSON path, so the client sends `org`.
      const key = match[1] && parameterKeySegments(match[1])[0];
      if (key) {
        keys.add(key);
      }
    }
  }
  return [...keys];
}

let nextParameterId = 1;

/** A new, empty row for `key`, or for a key still to be typed. */
export function createConnectionParameter(key: string): ConnectionParameter {
  return { id: nextParameterId++, key, value: '' };
}

/** A value as typed into a parameter row: JSON when it parses as JSON, otherwise the text itself. */
export function coerceParameterValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** A value as a row shows it: text as itself, unless it would read back as another kind, and anything else as JSON. */
export function toParameterText(value: unknown): string {
  return typeof value === 'string' && typeof coerceParameterValue(value) === 'string'
    ? value
    : (JSON.stringify(value) ?? '');
}

/**
 * A value as typed, sent as the kind its key needs: `"42"` stays text for a text column and becomes 42
 * for a number column. Text that does not fit the kind goes as typed; an untyped key is guessed.
 */
function toParameterValue(text: string, kind: ConnectionParameterKind | null | undefined): unknown {
  if (kind === 'string') {
    // Quoting was how a value was kept as text before keys had kinds, so a quoted value loses its quotes.
    const parsed = coerceParameterValue(text);
    return typeof parsed === 'string' ? parsed : text;
  }
  if (kind === 'number') {
    const number = Number(text);
    return text.trim() !== '' && Number.isFinite(number) ? number : text;
  }
  const flag = text.trim().toLowerCase();
  if (kind === 'boolean' && (flag === 'true' || flag === 'false')) {
    return flag === 'true';
  }
  return coerceParameterValue(text);
}

/** The rows as the object the client sends on connect. Rows without a key are skipped; no rows sends nothing. */
export function toConnectionParams(
  parameters: ConnectionParameter[],
  kinds?: ConnectionParameterKinds | null
): Record<string, unknown> | undefined {
  const entries = parameters
    .filter(({ key }) => key.trim().length > 0)
    .map(({ key, value }) => [key.trim(), toParameterValue(value, kinds?.get(key.trim()))] as const);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}
