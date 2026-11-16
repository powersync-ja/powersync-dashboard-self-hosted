import { InstanceRequestTimeoutError, InstanceUnreachableError } from '../../src/instance-data/InstanceData';
import { createInMemoryInstanceData as createWithNotifications } from '../../src/testing';
import { describeInstanceDataContract } from '../../src/testing/contract';
import type { InMemoryInstanceDataOptions } from '../../src/testing/InMemoryInstanceData';

// Without notifications, it stands in for an adapter that announces no sync config changes.
for (const notifications of [true, false]) {
  const createInMemoryInstanceData = (options: InMemoryInstanceDataOptions = {}) =>
    createWithNotifications({ notifications, ...options });

  describeInstanceDataContract(notifications ? 'In-memory' : 'In-memory without notifications', {
    withDiagnostics: (diagnostics) => createInMemoryInstanceData({ diagnostics }),
    withFailingDiagnostics: () => {
      const instanceData = createInMemoryInstanceData();
      instanceData.failNextDiagnostics(new Error('Service unavailable'));
      return instanceData;
    },
    withUnreachableInstance: () => {
      const instanceData = createInMemoryInstanceData();
      instanceData.failNextDiagnostics(new InstanceUnreachableError());
      return instanceData;
    },
    withSyncConfig: (content) =>
      createInMemoryInstanceData({ syncConfig: content === null ? {} : { active: { content } } }),
    withSchema: (schema) => createInMemoryInstanceData({ schema }),
    withValidationIssues: (issues) => createInMemoryInstanceData({ validate: () => ({ errors: issues }) }),
    withFailingValidation: () => {
      const instanceData = createInMemoryInstanceData();
      instanceData.failNextValidation(new Error('Validation is unavailable'));
      return instanceData;
    },
    withValidationTimeout: () => {
      const instanceData = createInMemoryInstanceData();
      instanceData.failNextValidation(new InstanceRequestTimeoutError('Validation timed out.'));
      return instanceData;
    },
    withOutsideChanges: () => {
      const instanceData = createInMemoryInstanceData();
      return {
        instanceData,
        changeSyncConfigElsewhere: (content) => instanceData.setSyncConfig({ active: { content } }),
        changeDraftElsewhere: (content) => instanceData.changeDraftElsewhere(content)
      };
    },
    withDeployments: (outcome) => {
      const instanceData = createInMemoryInstanceData();
      if (outcome === 'rejected') {
        instanceData.failNextDeployment(new Error('Plan limit reached'));
      }
      return instanceData;
    },
    withReprocess: (outcome, syncConfig) => {
      const instanceData = createInMemoryInstanceData(
        syncConfig ? { syncConfig: { active: { content: syncConfig } } } : {}
      );
      if (outcome === 'rejected') {
        instanceData.failNextReprocess(new Error('A sync config is still deploying'));
      }
      return instanceData;
    }
  });
}
