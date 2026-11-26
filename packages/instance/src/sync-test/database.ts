/**
 * @fileoverview The Sync Test database: the database a headless client syncs another user's data into,
 * in this browser. It loads `@powersync/web`, so it has its own entry, apart from the project schema.
 */

export {
  createDiagnosticsDatabase,
  deleteDiagnosticsDatabase,
  DIAGNOSTICS_DB_FILENAME,
  selectDiagnosticsVfs
} from './database/createDiagnosticsDatabase';
export { acquireDatabaseLock } from './database/databaseLock';
export { deleteDatabase } from './database/deleteDatabase';
export { readInferredSchema, schemaKey } from './database/inferSchema';
