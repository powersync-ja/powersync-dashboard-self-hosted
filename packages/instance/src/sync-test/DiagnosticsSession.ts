import {
  acquireDatabaseLock,
  createDiagnosticsDatabase,
  deleteDatabase,
  DIAGNOSTICS_DB_FILENAME,
  readInferredSchema,
  schemaKey,
  selectDiagnosticsVfs
} from './database';
import { createIntegration, type SdkIntegration, type StreamDefinition } from '@powersync/diagnostics/agent';
import type {
  PowerSyncBackendConnector,
  PowerSyncCredentials,
  PowerSyncDatabase,
  SyncOptions,
  SyncStatus,
  WASQLiteVFS
} from '@powersync/web';
import { z } from 'zod';
import { detectCheckpointMode } from './checkpointMode';
import { DiagnosticsConnector } from './DiagnosticsConnector';
import type { StreamSubscription } from './streams';
import { withSessionActions } from './sessionActions';

export interface DiagnosticsSessionOptions {
  credentials: PowerSyncCredentials;
  /** The token's subject: with the endpoint, who the downloaded data belongs to. */
  subject: string;
  /** Client parameters sent on connect. */
  params?: Record<string, unknown>;
  /** Sync Streams subscribed to before connecting, so the first sync includes them. */
  streams?: StreamSubscription[];
  /** The deployed Sync Config's Sync Streams, which the DevTools Streams tab suggests. */
  streamDefinitions?: StreamDefinition[];
}

/** How the owner runs a session: whether it starts empty, and what DevTools' Clear & re-sync does. */
export interface DiagnosticsSessionLifecycle {
  /** Deletes the database before opening it, even when the identity has not changed. */
  isFresh: boolean;
  /** Replaces this session with one on an empty database; resolves once the new one is open. */
  onClearData: () => Promise<void>;
}

/** The connection the session opened, to reconnect with after applying an inferred schema. */
interface DiagnosticsConnection {
  connector: PowerSyncBackendConnector;
  options: SyncOptions;
}

/** Client parameters as the SDK sends them: JSON values only. */
const connectionParamsSchema = z.record(z.string(), z.json()).optional();

/**
 * The TTL, in seconds, of the Sync Streams a session subscribes to as it opens. Not DevTools' default
 * of 0: the PowerSync core moves a held subscription's expiry to now, then reads the clock again and
 * deletes what expired before it, so a held stream with a TTL of 0 is dropped whenever a millisecond
 * passes in between. A second never passes there, and a stream unsubscribed in DevTools still goes soon after.
 */
const STREAM_TTL_SECONDS = 1;

/** Where the identity of the last session is kept, so the next one knows whether to start from an empty database. */
const LAST_IDENTITY_KEY = 'powersync-sync-diagnostics:identity';

/**
 * One headless client connected with one development token, served to the DevTools page through its
 * agent. One database file serves every session, one at a time across tabs (see `acquireDatabaseLock`):
 * it is deleted, not cleared row by row, whenever the instance or the subject changes. A clear from
 * DevTools replaces the whole session with one on a deleted file, so the agent keeps the one database
 * it was built over. The client starts with no schema: after each completed download the tables are
 * inferred from the oplog and applied across a short disconnect, since the SDK only takes a schema
 * while disconnected.
 */
export class DiagnosticsSession {
  private db: PowerSyncDatabase | null = null;
  private agent: SdkIntegration | null = null;
  private served: SdkIntegration | null = null;
  private connection: DiagnosticsConnection | null = null;
  /** The database is created with no schema, so a sync that downloaded nothing has nothing to apply. */
  private appliedSchemaKey = schemaKey({});
  private inferredForSyncAt: number | null = null;
  private isApplyingSchema = false;
  private isClosed = false;
  private disposeStatusListener: (() => void) | null = null;
  private releaseDatabase: (() => void) | null = null;

  constructor(
    readonly options: DiagnosticsSessionOptions,
    private readonly lifecycle: DiagnosticsSessionLifecycle
  ) {}

  /** The integration the DevTools page talks to. Available once the session is open. */
  get integration(): SdkIntegration {
    if (!this.served) {
      throw new Error('The diagnostics session is not open.');
    }
    return this.served;
  }

  /**
   * A different instance or subject must not inherit the previous session's data, and a different
   * storage must not open files another VFS wrote: the write-ahead VFS keeps unmerged pages beside the file.
   */
  private identity(vfs: WASQLiteVFS): string {
    return `${this.options.credentials.endpoint}|${this.options.subject}|${vfs}`;
  }

  /**
   * Opens the database (empty when the identity changed), binds the agent and connects. Stops early
   * when the session is closed while opening, so a page left mid-connect leaves no client syncing.
   * Resolves with the error the service answered the connect with, if any: connecting resolves once
   * its first attempt settles, whether or not that attempt got through.
   */
  async open(): Promise<Error | undefined> {
    const release = await acquireDatabaseLock();
    if (this.isClosed) {
      release();
      return;
    }
    this.releaseDatabase = release;
    const vfs = selectDiagnosticsVfs();
    const identity = this.identity(vfs);
    const shouldStartEmpty = this.lifecycle.isFresh || readLastIdentity() !== identity;
    if (shouldStartEmpty) {
      await deleteDatabase(DIAGNOSTICS_DB_FILENAME);
    }
    if (this.isClosed) {
      return;
    }
    writeLastIdentity(identity);

    const db = createDiagnosticsDatabase(vfs);
    this.db = db;
    this.disposeStatusListener = db.registerListener({
      statusChanged: (status: SyncStatus) =>
        void this.handleStatus(db, status).catch((error: unknown) => {
          // Closing mid-read or mid-apply closes the database under it, which is nothing to report.
          if (!this.isClosed) {
            console.warn('Sync Test could not apply the inferred schema', error);
          }
        })
    });
    // The agent reads the connector from the database, which keeps it while connected from @powersync/web 2.5.
    const agent = createIntegration(db, '@powersync/web');
    this.agent = agent;
    this.served = withSessionActions(agent, {
      isLegacyCheckpointMode: () => this.connection?.options.checkpointMode === 'legacy',
      onClearData: () => this.lifecycle.onClearData(),
      streamDefinitions: this.options.streamDefinitions
    });

    const connector = new DiagnosticsConnector(this.options.credentials);
    const syncOptions: SyncOptions = {
      params: connectionParamsSchema.parse(this.options.params),
      // Request mode lets DevTools confirm the client is caught up ("Sync now"), where the service supports it.
      checkpointMode: await detectCheckpointMode(this.options.credentials)
    };
    if (this.isClosed) {
      return;
    }
    // Through the agent, so the DevTools Streams tab can drop them, and they go when the session closes.
    // The agent keeps one handle per stream and parameters, so each is subscribed once.
    const streams = new Map(
      this.options.streams?.map((stream) => [JSON.stringify([stream.name, stream.params]), stream])
    );
    for (const { name, params } of streams.values()) {
      await agent.action({ action: 'subscribeStream', args: { name, params, ttl: STREAM_TTL_SECONDS } });
      // Closing released the agent's handles before this one was kept, so it is released here.
      if (this.isClosed) {
        await agent.action({ action: 'unsubscribeStream', args: { name, params } });
        return;
      }
    }
    this.connection = { connector, options: syncOptions };
    await db.connect(connector, syncOptions);
    return db.currentStatus.downloadError;
  }

  /** Stops serving, disconnects, closes the database and frees it for the next session. Safe to call more than once. */
  async close(): Promise<void> {
    if (this.isClosed) {
      return;
    }
    this.isClosed = true;
    this.disposeStatusListener?.();
    try {
      await this.agent?.close();
      await this.db?.disconnect();
      // A database that failed to open rejects closing with that same error, which open() has already thrown.
      await this.db?.close().catch(() => undefined);
    } finally {
      this.releaseDatabase?.();
      this.releaseDatabase = null;
    }
  }

  private async handleStatus(db: PowerSyncDatabase, status: SyncStatus): Promise<void> {
    const syncedAt = status.lastSyncedAt?.getTime() ?? null;
    const isSettled = !status.downloading && syncedAt !== null && syncedAt !== this.inferredForSyncAt;
    if (!isSettled || this.isApplyingSchema || this.isClosed) {
      return;
    }
    this.inferredForSyncAt = syncedAt;
    // Held from before the read, so a second checkpoint landing while it runs doesn't apply the schema too.
    this.isApplyingSchema = true;
    try {
      const inferred = await readInferredSchema(db);
      const connection = this.connection;
      if (inferred.key === this.appliedSchemaKey || this.isClosed || !connection) {
        return;
      }
      await db.disconnect();
      try {
        await db.updateSchema(inferred.schema);
        this.appliedSchemaKey = inferred.key;
      } finally {
        // A schema that failed to apply still leaves the client connected, as it was before.
        if (!this.isClosed) {
          await db.connect(connection.connector, connection.options);
        }
      }
    } finally {
      this.isApplyingSchema = false;
    }
  }
}

function readLastIdentity(): string | null {
  try {
    return localStorage.getItem(LAST_IDENTITY_KEY);
  } catch {
    return null;
  }
}

function writeLastIdentity(identity: string): void {
  try {
    localStorage.setItem(LAST_IDENTITY_KEY, identity);
  } catch {
    // Storage may be unavailable; the next session then starts from an empty database, the safe side.
  }
}
