/**
 * @fileoverview An `InstanceData` adapter held in memory
 * @module testing/InMemoryInstanceData
 *
 * Backs shared-feature tests and serves as a development fixture. It holds a snapshot the test
 * changes directly, so it stands in for what a real adapter would fetch.
 */

import type {
  DeployedSyncConfig,
  InstanceCapabilities,
  InstanceConnectionUrls,
  InstanceData,
  InstanceFeatureEvent,
  InstanceSchema,
  InstanceSourceConnection,
  ServiceDiagnostics,
  SyncConfigDraft,
  SyncConfigValidationResponse,
  SyncRulesMigrator
} from '../instance-data/InstanceData';

export class InMemoryDiagnosticsNotSetError extends Error {
  constructor() {
    super('In-memory instance data has no diagnostics. Pass `diagnostics` or call `setDiagnostics()`.');
    this.name = 'InMemoryDiagnosticsNotSetError';
  }
}

/** Every capability available, the default for in-memory instance data. */
export const ALL_CAPABILITIES_AVAILABLE: InstanceCapabilities = {
  diagnostics: { status: 'available' },
  viewSyncConfig: { status: 'available' },
  editSyncConfig: { status: 'available' },
  validateSyncConfig: { status: 'available' },
  deploySyncConfig: { status: 'available' },
  schema: { status: 'available' },
  reprocess: { status: 'available' }
};

const DEFAULT_CONNECTION_URLS: InstanceConnectionUrls = { client: 'https://instance-1.powersync.example' };

export interface InMemoryInstanceDataOptions {
  instanceId?: string;
  /** Defaults every capability to available */
  capabilities?: Partial<InstanceCapabilities>;
  /** Defaults to an example client URL */
  connectionUrls?: InstanceConnectionUrls;
  /** Defaults to not knowing */
  supabaseAuth?: boolean;
  /** Without it, diagnostics requests reject with `InMemoryDiagnosticsNotSetError` */
  diagnostics?: ServiceDiagnostics;
  /** Defaults to nothing deployed */
  syncConfig?: DeployedSyncConfig;
  /**
   * Whether the adapter tells subscribers that the deployed sync config changed, as Cloud's
   * synced database does. Defaults to `true`. `false` leaves out `subscribeToSyncConfig`, as the
   * Service adapter does, so features must read the sync config again after their own actions.
   */
  notifications?: boolean;
  /** Defaults to no draft */
  draft?: SyncConfigDraft | null;
  /** Defaults to a source database with no tables */
  schema?: InstanceSchema;
  /** Defaults to unknown connection types */
  sourceConnections?: readonly InstanceSourceConnection[];
  /** Defaults to finding no issues in any content */
  validate?: (content: string) => SyncConfigValidationResponse;
  /** Defaults to a migrator that rewrites nothing; `Error` makes loading it fail */
  syncRulesMigrator?: SyncRulesMigrator | Error;
}

/** A write the draft store received, in the order it received them. */
export type InMemoryDraftWrite = { type: 'save'; content: string } | { type: 'discard' };

export interface InMemoryInstanceData extends InstanceData {
  /** Replaces the snapshot the next diagnostics request returns. */
  setDiagnostics(diagnostics: ServiceDiagnostics): void;
  /** Makes the next diagnostics request reject with `error`; later requests resolve again. */
  failNextDiagnostics(error: Error): void;
  /** How many diagnostics requests the adapter has received. */
  readonly diagnosticsRequestCount: number;
  /**
   * Replaces the deployed sync config, as a deployment elsewhere would, and notifies subscribers
   * unless `notifications` is `false`.
   */
  setSyncConfig(syncConfig: DeployedSyncConfig): void;
  /** Makes the next sync config request reject with `error`; later requests resolve again. */
  failNextSyncConfig(error: Error): void;
  /** The draft as stored now, without going through `syncConfigDrafts.get()`. */
  readonly storedDraft: SyncConfigDraft | null;
  /** Every save and discard the draft store received, in order. */
  readonly draftWrites: readonly InMemoryDraftWrite[];
  /** Changes the stored draft as another tab would, and notifies subscribers. */
  changeDraftElsewhere(content: string | null): void;
  /**
   * Holds draft saves: they are recorded but neither stored nor resolved until the returned
   * function is called, which applies them in order. Discards still apply at once, so a slow save
   * can land after a later discard, as it can against a real store.
   */
  holdDraftSaves(): () => Promise<void>;
  /** Replaces the schema the next schema request returns. */
  setSchema(schema: InstanceSchema): void;
  /** Makes the next schema request reject with `error`; later requests resolve again. */
  failNextSchema(error: Error): void;
  /** How many schema requests the adapter has received. */
  readonly schemaRequestCount: number;
  /** Every content validated, in order. */
  readonly validatedContents: readonly string[];
  /** Makes the next validation reject with `error`; later validations resolve again. */
  failNextValidation(error: Error): void;
  /** Holds validations until the returned function is called, which settles them in order. */
  holdValidations(): () => Promise<void>;
  /** Every content deployed, in order, accepted or not. */
  readonly deployedContents: readonly string[];
  /** Makes the next deployment reject with `error`; later deployments are accepted again. */
  failNextDeployment(error: Error): void;
  /** Holds deployments until the returned function is called, which settles them in order. */
  holdDeployments(): () => Promise<void>;
  /** How many reprocess requests the adapter has received, accepted or not. */
  readonly reprocessCount: number;
  /** Makes the next reprocess reject with `error`; later ones are accepted again. */
  failNextReprocess(error: Error): void;
  /** Holds reprocess requests until the returned function is called, which settles them in order. */
  holdReprocess(): () => Promise<void>;
  /** Every event features tracked, in order. */
  readonly trackedEvents: readonly InstanceFeatureEvent[];
}

const EMPTY_SCHEMA: InstanceSchema = { connections: [], defaultSchema: 'public' };

/** Stands in for the real migrator: Sync Rules come back unchanged, as if already Sync Streams. */
const IDENTITY_MIGRATOR: SyncRulesMigrator = {
  syncRulesToSyncStreams: (source) => ({ type: 'success', result: source })
};

/** Lets a test hold calls and release them later, in the order they were made. */
const createGate = () => {
  let held: Array<() => void> | null = null;
  return {
    pass<T>(run: () => Promise<T>): Promise<T> {
      if (!held) {
        return run();
      }
      const queue = held;
      return new Promise<T>((resolve, reject) => {
        queue.push(() => {
          run().then(resolve, reject);
        });
      });
    },
    hold() {
      const queue: Array<() => void> = [];
      held = queue;
      return async () => {
        held = null;
        for (const release of queue) {
          release();
        }
        await Promise.resolve();
      };
    }
  };
};

export function createInMemoryInstanceData(options: InMemoryInstanceDataOptions = {}): InMemoryInstanceData {
  let diagnostics = options.diagnostics;
  let nextDiagnosticsError: Error | undefined;
  let diagnosticsRequestCount = 0;

  let syncConfig: DeployedSyncConfig = options.syncConfig ?? {};
  let nextSyncConfigError: Error | undefined;
  const hasSyncConfigNotifications = options.notifications ?? true;
  const syncConfigListeners = new Set<() => void>();

  let draft: SyncConfigDraft | null = options.draft ?? null;
  const draftWrites: InMemoryDraftWrite[] = [];
  const draftListeners = new Set<() => void>();
  let heldDraftSaves: Array<() => void> | null = null;

  let schema = options.schema ?? EMPTY_SCHEMA;
  let schemaRequestCount = 0;
  let nextSchemaError: Error | undefined;

  const validate = options.validate ?? (() => ({ errors: [] }));
  const validatedContents: string[] = [];
  let nextValidationError: Error | undefined;
  const validationGate = createGate();

  const deployedContents: string[] = [];
  let nextDeploymentError: Error | undefined;
  const deploymentGate = createGate();

  let reprocessCount = 0;
  let nextReprocessError: Error | undefined;
  const reprocessGate = createGate();

  const trackedEvents: InstanceFeatureEvent[] = [];

  const applyDraftSave = (apply: () => void): Promise<void> => {
    if (!heldDraftSaves) {
      apply();
      return Promise.resolve();
    }
    const held = heldDraftSaves;
    return new Promise((resolve) => {
      held.push(() => {
        apply();
        resolve();
      });
    });
  };

  const subscribeWith = (listeners: Set<() => void>) => (onChange: () => void) => {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  };

  const notify = (listeners: Set<() => void>) => {
    for (const listener of [...listeners]) {
      listener();
    }
  };

  const changeSyncConfig = (next: DeployedSyncConfig) => {
    syncConfig = next;
    notify(syncConfigListeners);
  };

  return {
    instanceId: options.instanceId ?? 'instance_1',
    sourceConnections: options.sourceConnections,
    capabilities: {
      ...ALL_CAPABILITIES_AVAILABLE,
      ...options.capabilities
    },
    connectionUrls: options.connectionUrls ?? DEFAULT_CONNECTION_URLS,
    supabaseAuth: options.supabaseAuth,
    async getDiagnostics() {
      diagnosticsRequestCount++;
      if (nextDiagnosticsError) {
        const error = nextDiagnosticsError;
        nextDiagnosticsError = undefined;
        throw error;
      }
      if (!diagnostics) {
        throw new InMemoryDiagnosticsNotSetError();
      }
      return structuredClone(diagnostics);
    },
    setDiagnostics(next) {
      diagnostics = next;
    },
    failNextDiagnostics(error) {
      nextDiagnosticsError = error;
    },
    get diagnosticsRequestCount() {
      return diagnosticsRequestCount;
    },
    async getSyncConfig() {
      if (nextSyncConfigError) {
        const error = nextSyncConfigError;
        nextSyncConfigError = undefined;
        throw error;
      }
      return structuredClone(syncConfig);
    },
    ...(hasSyncConfigNotifications ? { subscribeToSyncConfig: subscribeWith(syncConfigListeners) } : {}),
    setSyncConfig: changeSyncConfig,
    failNextSyncConfig(error) {
      nextSyncConfigError = error;
    },
    syncConfigDrafts: {
      async get() {
        return structuredClone(draft);
      },
      save(content) {
        draftWrites.push({ type: 'save', content });
        return applyDraftSave(() => {
          draft = { content, savedAt: new Date() };
        });
      },
      async discard() {
        draftWrites.push({ type: 'discard' });
        draft = null;
      },
      subscribe: subscribeWith(draftListeners)
    },
    get storedDraft() {
      return structuredClone(draft);
    },
    get draftWrites() {
      return draftWrites;
    },
    changeDraftElsewhere(content) {
      draft = content === null ? null : { content, savedAt: new Date() };
      notify(draftListeners);
    },
    holdDraftSaves() {
      const held: Array<() => void> = [];
      heldDraftSaves = held;
      return async () => {
        heldDraftSaves = null;
        for (const apply of held) {
          apply();
        }
      };
    },
    async getSchema() {
      schemaRequestCount++;
      if (nextSchemaError) {
        const error = nextSchemaError;
        nextSchemaError = undefined;
        throw error;
      }
      return structuredClone(schema);
    },
    failNextSchema(error) {
      nextSchemaError = error;
    },
    setSchema(next) {
      schema = next;
    },
    get schemaRequestCount() {
      return schemaRequestCount;
    },
    validateSyncConfig(content) {
      validatedContents.push(content);
      const error = nextValidationError;
      nextValidationError = undefined;
      return validationGate.pass(async () => {
        if (error) {
          throw error;
        }
        return validate(content);
      });
    },
    get validatedContents() {
      return validatedContents;
    },
    failNextValidation(error) {
      nextValidationError = error;
    },
    holdValidations: () => validationGate.hold(),
    deploySyncConfig(content) {
      deployedContents.push(content);
      const error = nextDeploymentError;
      nextDeploymentError = undefined;
      return deploymentGate.pass(async () => {
        if (error) {
          throw error;
        }
        // Like the Service: the accepted config deploys, and replaces the active one once ready.
        changeSyncConfig({ active: syncConfig.active, deploying: { content } });
      });
    },
    get deployedContents() {
      return deployedContents;
    },
    failNextDeployment(error) {
      nextDeploymentError = error;
    },
    holdDeployments: () => deploymentGate.hold(),
    reprocess() {
      reprocessCount++;
      const error = nextReprocessError;
      nextReprocessError = undefined;
      return reprocessGate.pass(async () => {
        if (error) {
          throw error;
        }
        // Models the Service, whose reprocess deploys the active config again from the source
        // database, so it reads back as deploying. Cloud never reports a reprocess as deploying;
        // the contract accepts either.
        if (syncConfig.active) {
          changeSyncConfig({ active: syncConfig.active, deploying: { content: syncConfig.active.content } });
        }
      });
    },
    get reprocessCount() {
      return reprocessCount;
    },
    failNextReprocess(error) {
      nextReprocessError = error;
    },
    holdReprocess: () => reprocessGate.hold(),
    async loadSyncRulesMigrator() {
      const migrator = options.syncRulesMigrator ?? IDENTITY_MIGRATOR;
      if (migrator instanceof Error) {
        throw migrator;
      }
      return migrator;
    },
    track(event) {
      trackedEvents.push(event);
    },
    get trackedEvents() {
      return trackedEvents;
    }
  };
}
