import type { CommonPowerSyncDatabase, PowerSyncBackendConnector, PowerSyncCredentials } from '@powersync/web';

/** Connects one read-only test client. SQL console writes stay local to this browser. */
export class DiagnosticsConnector implements PowerSyncBackendConnector {
  constructor(private readonly credentials: PowerSyncCredentials) {}

  async fetchCredentials(): Promise<PowerSyncCredentials> {
    return this.credentials;
  }

  async uploadData(database: CommonPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction();
    await transaction?.complete();
  }
}
