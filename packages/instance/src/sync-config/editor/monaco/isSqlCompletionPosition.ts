import { isMap, isScalar, isSeq, parseDocument } from 'yaml';

const CURSOR_MARKER = '__POWERSYNC_SQL_COMPLETION_CURSOR__';
const BUCKET_SQL_FIELDS = new Set(['data', 'parameters']);

function isSqlPath(path: (string | number)[]): boolean {
  const [section, name, field, entry] = path;
  const hasDefinitionName = typeof name === 'string';
  const isScalarOrListEntry = path.length === 3 || (path.length === 4 && typeof entry === 'number');

  if (section === 'with' && path.length === 2 && hasDefinitionName) {
    return true;
  }

  if (!hasDefinitionName || typeof field !== 'string') {
    return false;
  }

  if (section === 'streams') {
    const isCommonTableExpression = field === 'with' && path.length === 4 && typeof entry === 'string';
    const isQuery = field === 'query' && path.length === 3;
    const isQueryListEntry = field === 'queries' && path.length === 4 && typeof entry === 'number';
    return isCommonTableExpression || isQuery || isQueryListEntry;
  }

  if (section === 'bucket_definitions') {
    return BUCKET_SQL_FIELDS.has(field) && isScalarOrListEntry;
  }

  return section === 'event_definitions' && field === 'payloads' && isScalarOrListEntry;
}

/**
 * Finds SQL values in the recoverable YAML syntax tree. Inserting a marker makes
 * an empty value or an unfinished block scalar visible to the parser while the
 * user is typing, without treating adjacent YAML keys or comments as SQL.
 */
export function isSqlCompletionPosition(text: string, offset: number): boolean {
  const document = parseDocument(text.slice(0, offset) + CURSOR_MARKER + text.slice(offset), {
    strict: false,
    uniqueKeys: false
  });
  // Shared across the walk; each branch pushes its key and pops it on return.
  const path: (string | number)[] = [];

  function containsSqlCursor(node: unknown): boolean {
    const isCollection = isMap(node) || isSeq(node);
    const isCursorOutsideCollection =
      isCollection && !!node.range && (offset < node.range[0] || offset > node.range[2]);
    if (isCursorOutsideCollection) {
      return false;
    }

    if (isScalar(node)) {
      const range = node.range;
      if (!range || offset < range[0] || offset >= range[1]) {
        return false;
      }

      const isBlockScalar = node.type === 'BLOCK_LITERAL' || node.type === 'BLOCK_FOLDED';
      if (isBlockScalar) {
        const headerEnd = text.indexOf('\n', range[0]);
        if (headerEnd === -1 || offset <= headerEnd) {
          return false;
        }
      }

      return isSqlPath(path);
    }

    if (isMap(node)) {
      return node.items.some((pair) => {
        if (!isScalar(pair.key) || typeof pair.key.value !== 'string') {
          return false;
        }
        return containsSqlCursorAt(pair.value, pair.key.value);
      });
    }

    if (isSeq(node)) {
      return node.items.some((item, index) => containsSqlCursorAt(item, index));
    }

    return false;
  }

  function containsSqlCursorAt(node: unknown, segment: string | number): boolean {
    path.push(segment);
    const isFound = containsSqlCursor(node);
    path.pop();
    return isFound;
  }

  return containsSqlCursor(document.contents);
}
