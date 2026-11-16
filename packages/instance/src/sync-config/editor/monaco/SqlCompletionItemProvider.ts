import type * as Monaco from 'monaco-editor';
import type { languages, editor, Position, IRange } from 'monaco-editor';
import { BackwardIterator } from './BackwardIterator';
import type { ContextProvider } from './sql-context.types';
import { readIdents } from './indents';
import { isSqlCompletionPosition } from './isSqlCompletionPosition';
import { isSyncConfigModel } from './sync-config-model';

interface ExtendedCompletionItem extends languages.CompletionItem {
  label: languages.CompletionItemLabel;
  tables?: string[];
}

interface SqlCompletionItemOptions extends Partial<Omit<ExtendedCompletionItem, 'label' | 'kind'>> {
  label: string;
}

// Kinds are named rather than imported, so this module needs no editor environment.
const SQL_COMPLETION_CATEGORIES = {
  table: { order: 0, label: 'Table', kind: 'Class' },
  column: { order: 1, label: 'Column', kind: 'Field' },
  keyword: { order: 2, label: 'Keyword', kind: 'Keyword' },
  function: { order: 3, label: 'Function', kind: 'Function' },
  schema: { order: 4, label: 'Schema', kind: 'Module' },
  connection: { order: 5, label: 'Connection', kind: 'Module' }
} satisfies Record<string, { order: number; label: string; kind: keyof typeof languages.CompletionItemKind }>;

export class SqlCompletionItemProvider implements languages.CompletionItemProvider {
  triggerCharacters: string[] = ['.'];

  schemaProvider: ContextProvider;

  /** Monaco's enums, from the loaded instance, so importing this needs no editor environment. */
  private readonly CompletionItemKind: typeof languages.CompletionItemKind;
  private readonly CompletionItemInsertTextRule: typeof languages.CompletionItemInsertTextRule;

  constructor(schemaProvider: ContextProvider, monaco: Pick<typeof Monaco, 'languages'>) {
    this.schemaProvider = schemaProvider;
    this.CompletionItemKind = monaco.languages.CompletionItemKind;
    this.CompletionItemInsertTextRule = monaco.languages.CompletionItemInsertTextRule;
  }

  async provideCompletionItems(
    model: editor.ITextModel,
    position: Position,
    context: languages.CompletionContext
  ): Promise<languages.CompletionList> {
    const { CompletionItemKind, CompletionItemInsertTextRule } = this;
    const text = model.getValue();

    const isSqlValue = isSyncConfigModel(model.uri) && isSqlCompletionPosition(text, model.getOffsetAt(position));
    if (!isSqlValue) {
      return { suggestions: [] };
    }

    const functions = await this.schemaProvider.getFunctions();
    const keywords = await this.schemaProvider.getKeywords();
    const pschema = await this.schemaProvider.getSchema();

    const schemaCache = pschema.connections.flatMap((connection) => connection.schemas);
    const tableCache = pschema.connections.flatMap((connection) =>
      connection.schemas.flatMap((schema) => {
        return schema.tables.map((table) => {
          return { ...table, schema: schema.name };
        });
      })
    );

    const items: ExtendedCompletionItem[] = [];
    const scenarioFound = false;

    const iterator = new BackwardIterator(text, position.column - 1 - 1, position.lineNumber - 1);

    const word = model.getWordAtPosition(position);
    const range: IRange = {
      startLineNumber: position.lineNumber,
      startColumn: word?.startColumn ?? position.column,
      endLineNumber: position.lineNumber,
      endColumn: word?.endColumn ?? position.column
    };

    function item(
      category: keyof typeof SQL_COMPLETION_CATEGORIES,
      options: SqlCompletionItemOptions
    ): ExtendedCompletionItem {
      const { order, label: categoryLabel, kind } = SQL_COMPLETION_CATEGORIES[category];
      return {
        ...options,
        insertText: options.insertText ?? options.label,
        label: {
          label: options.label,
          description: options.detail ? `${categoryLabel} · ${options.detail}` : categoryLabel
        },
        kind: CompletionItemKind[kind],
        sortText: `${order}_${options.label.toLowerCase()}`,
        range: range
      };
    }

    if (context.triggerCharacter === '.') {
      const idents = readIdents(iterator, 3);
      let pos = 0;

      let schema = schemaCache.find((sch) => {
        const id = idents[pos];
        if (!id) {
          return false;
        }
        return (
          (id.isQuoted && sch.name === id.name) ||
          (!id.isQuoted && sch.name.toLocaleLowerCase() == id.name.toLocaleLowerCase())
        );
      });

      if (!schema) {
        schema = schemaCache.find((sch) => {
          return sch.name == 'public';
        });
      } else {
        pos++;
      }

      if (idents.length == pos) {
        tableCache.forEach((tbl) => {
          if (tbl.schema != schema?.name) {
            return;
          }
          items.push(
            item('table', {
              label: tbl.name,
              detail: tbl.schema !== 'public' ? tbl.schema : undefined
            })
          );
        });
        return { suggestions: items };
      }

      const table = tableCache.find((tbl) => {
        const id = idents[pos];
        if (!id || !schema) {
          return false;
        }
        return (
          (tbl.schema == schema.name && id.isQuoted && tbl.name === id.name) ||
          (!id.isQuoted && tbl.name.toLocaleLowerCase() == id.name.toLocaleLowerCase())
        );
      });

      if (table) {
        table.columns.forEach((field) => {
          items.push(
            item('column', {
              label: field.name,
              detail: field.type
            })
          );
        });
      }
      return { suggestions: items };
    }

    if (!scenarioFound) {
      for (const connection of pschema.connections) {
        if (connection.tag != 'default') {
          items.push(
            item('connection', {
              label: connection.tag
            })
          );
        }

        for (const schema of connection.schemas) {
          items.push(
            item('schema', {
              label: schema.name
            })
          );

          for (const table of schema.tables) {
            items.push(
              item('table', {
                label: table.name,
                detail: `${schema.name}.${table.name}`,
                insertText: table.name
              })
            );

            for (const column of table.columns) {
              const foundItem = items.find(
                (i) => i.label.label === column.name && i.kind === CompletionItemKind.Field && i.detail === column.type
              );
              if (foundItem) {
                if (foundItem.tables) {
                  foundItem.tables.push(table.name);
                  foundItem.tables.sort();
                  foundItem.documentation = foundItem.tables.join(', ');
                }
              } else {
                items.push(
                  item('column', {
                    label: column.name,
                    detail: column.type,
                    documentation: table.name,
                    tables: [table.name]
                  })
                );
              }
            }
          }
        }
      }

      for (const fn of functions) {
        items.push(
          item('function', {
            label: fn.label ?? fn.name + '()',
            insertText: fn.insertSnippet ?? fn.name + '($0)',
            insertTextRules: CompletionItemInsertTextRule.InsertAsSnippet,
            detail: fn.detail,
            documentation: fn.documentation
          })
        );
      }

      for (const keyword of keywords) {
        items.push(
          item('keyword', {
            label: keyword.name,
            detail: keyword.detail,
            documentation: keyword.documentation
          })
        );
      }
    }
    return { suggestions: items };
  }
}
