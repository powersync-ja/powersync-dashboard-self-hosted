import type { SourceConnectionMap } from '@powersync/service-sync-rules';
import type { InstanceSchema } from '../../../instance-data/InstanceData';

export interface SyncConfigContextListener {
  schemaUpdated?: (schema: InstanceSchema | undefined) => void;
  connectionsUpdated?: (connections: SourceConnectionMap | undefined) => void;
}

/**
 * Holds the selected instance's details Monaco's autocomplete and diagnostics check sync config
 * against: the source database schema, and the connection types the validator needs for
 * source-specific options.
 */
export class SyncConfigContextProvider {
  private currentSchema: InstanceSchema | undefined;
  private currentConnections: SourceConnectionMap | undefined;
  private listeners = new Set<SyncConfigContextListener>();

  getSchema(): InstanceSchema | undefined {
    return this.currentSchema;
  }

  /** `undefined` while the instance's schema is unknown, so nothing falls back on a previous one. */
  setSchema(schema: InstanceSchema | undefined) {
    this.currentSchema = schema;
    for (const listener of [...this.listeners]) {
      listener.schemaUpdated?.(schema);
    }
  }

  getConnections(): SourceConnectionMap | undefined {
    return this.currentConnections;
  }

  /** `undefined` when the connection types are unknown, so nothing falls back on a previous instance's. */
  setConnections(connections: SourceConnectionMap | undefined) {
    this.currentConnections = connections;
    for (const listener of [...this.listeners]) {
      listener.connectionsUpdated?.(connections);
    }
  }

  /** Returns a function that stops the listener. */
  registerListener(listener: SyncConfigContextListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}
