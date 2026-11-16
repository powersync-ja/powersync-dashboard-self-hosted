/**
 * @fileoverview The shapes of the PowerSync Service responses the dashboard reads
 * @module service/service-responses
 *
 * They follow `@powersync/service-types` and the Service's sync-rules routes. Objects are loose, so
 * fields a newer Service adds pass through: the Service only ever adds fields.
 */

import { z } from 'zod';

const replicationError = z.looseObject({
  level: z.enum(['warning', 'fatal']),
  message: z.string(),
  location: z.looseObject({ start_offset: z.number(), end_offset: z.number() }).optional(),
  ts: z.string().optional()
});

const tableInfo = z.looseObject({
  schema: z.string(),
  name: z.string(),
  pattern: z.string().optional(),
  replication_id: z.array(z.string()),
  data_queries: z.boolean(),
  parameter_queries: z.boolean(),
  errors: z.array(replicationError)
});

const syncRulesStatus = z.looseObject({
  version_label: z.string().nullable().optional(),
  content: z.string().optional(),
  connections: z.array(
    z.looseObject({
      id: z.string(),
      tag: z.string(),
      slot_name: z.string(),
      initial_replication_done: z.boolean(),
      last_lsn: z.string().optional(),
      last_keepalive_ts: z.string().optional(),
      last_checkpoint_ts: z.string().optional(),
      replication_lag_bytes: z.number().optional(),
      wal_status: z.string().optional(),
      safe_wal_size: z.number().optional(),
      max_slot_wal_keep_size: z.number().optional(),
      tables: z.array(tableInfo)
    })
  ),
  errors: z.array(replicationError)
});

/** `POST /api/admin/v1/diagnostics` */
export const diagnosticsResponse = z.looseObject({
  connections: z.array(
    z.looseObject({
      id: z.string(),
      postgres_uri: z.string(),
      connected: z.boolean(),
      errors: z.array(replicationError)
    })
  ),
  active_sync_rules: syncRulesStatus.optional(),
  deploying_sync_rules: syncRulesStatus.optional()
});

const sqliteType = z.enum(['null', 'blob', 'text', 'integer', 'real', 'numeric']);

/** `POST /api/admin/v1/schema` */
export const schemaResponse = z.looseObject({
  connections: z.array(
    z.looseObject({
      id: z.string().optional(),
      tag: z.string(),
      schemas: z.array(
        z.looseObject({
          name: z.string(),
          tables: z.array(
            z.looseObject({
              name: z.string(),
              columns: z.array(
                z.looseObject({
                  name: z.string(),
                  type: z.string().optional(),
                  internal_type: z.string().optional(),
                  pg_type: z.string().optional(),
                  // A type the dashboard doesn't know is left out, not rejected.
                  sqlite_type: z.union([z.number(), sqliteType]).optional().catch(undefined)
                })
              )
            })
          )
        })
      )
    })
  ),
  defaultConnectionTag: z.string().optional(),
  defaultSchema: z.string().optional()
});

/** `POST /api/admin/v1/validate`: the status the sync config would have, with the issues found */
export const validateResponse = z.looseObject({
  errors: z.array(replicationError)
});

const syncConfigVersion = z.looseObject({ content: z.string() });

/** `GET /api/sync-rules/v1/current`, which fails with `PSYNC_S4104` until a sync config is active */
export const currentSyncConfigResponse = z.looseObject({
  current: syncConfigVersion,
  next: syncConfigVersion.nullable().optional()
});

/** `POST /api/sync-rules/v1/deploy` and `POST /api/admin/v1/reprocess`: accepted, with the new slot */
export const acceptedResponse = z.looseObject({});

/** The Service has no active sync config. */
export const NO_ACTIVE_SYNC_CONFIG_CODE = 'PSYNC_S4104';
