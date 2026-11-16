import type { InstanceSchema } from '../../../instance-data/InstanceData';

export type MergedSchema = InstanceSchema & { defaultSchema: string };

/**
 * Merge schemas from multiple instances into a single output.
 *
 * If the instances all have the same defaultSchema, that is used
 * as the result defaultSchema. If not, the default for each is aliased as
 * "default", and that is used in the result.
 */
export function mergeSchemas(schemas: InstanceSchema[]): MergedSchema {
  if (schemas.length === 0) {
    return {
      defaultSchema: 'public',
      connections: []
    };
  }

  if (schemas.length === 1) {
    const schema = schemas[0]!;

    return {
      ...schema,
      defaultSchema: schema.defaultSchema ?? 'public'
    } as MergedSchema;
  }
  const connections: Record<string, Record<string, Record<string, Record<string, string>>>> = {};

  const defaultSchemas = new Set(schemas.map((schema) => schema.defaultSchema ?? 'public'));
  const mapDefault = defaultSchemas.size > 1;

  for (const config of schemas) {
    const defaultSchema = config.defaultSchema;
    for (const c of config.connections) {
      connections[c.tag] ??= {};
      const con = connections[c.tag]!;

      for (const s of c.schemas) {
        con[s.name] ??= {};
        if (mapDefault && s.name == defaultSchema) {
          con['default'] = con[s.name]!;
        }
        const sch = con[s.name]!;
        for (const t of s.tables) {
          sch[t.name] ??= {};
          const tab = sch[t.name]!;
          for (const c2 of t.columns) {
            tab[c2.name] ??= c2.type;
          }
        }
      }
    }
  }

  let defaultSchemaResult: string;
  if (mapDefault) {
    defaultSchemaResult = 'default';
  } else {
    defaultSchemaResult = [...defaultSchemas][0] ?? 'public';
  }

  return {
    defaultSchema: defaultSchemaResult,
    connections: Object.entries(connections).map(([name, schemas]) => {
      return {
        tag: name,
        schemas: Object.entries(schemas).map(([name, tables]) => {
          return {
            name,
            tables: Object.entries(tables).map(([name, columns]) => {
              return {
                name,
                columns: Object.entries(columns).map(([name, type]) => {
                  return {
                    name,
                    type,
                    // Not important for auto-complete
                    pg_type: 'unknown'
                  };
                })
              };
            })
          };
        })
      };
    })
  } satisfies MergedSchema;
}
