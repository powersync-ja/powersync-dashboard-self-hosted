/**
 * @fileoverview Whether two sync configs hold the same YAML, ignoring how it was carried
 * @module sync-config/editor/is-same-sync-config
 */

/**
 * Line endings, trailing spaces and surrounding blank lines change when YAML is pasted into a
 * configuration file (a `content: |` block keeps one trailing newline) or read back from it. None
 * of them changes the sync config. Comments and indentation still count.
 */
const normalize = (content: string) =>
  content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/^\n+|\n+$/g, '');

export const isSameSyncConfig = (a: string, b: string) => normalize(a) === normalize(b);
