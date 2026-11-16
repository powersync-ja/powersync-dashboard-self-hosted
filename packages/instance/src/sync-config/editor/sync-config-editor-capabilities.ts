/** The capability checks and explanations shared by editor controls and action handlers. */
import type { Capability, InstanceCapabilities } from '../../instance-data/InstanceData';

const unavailableReason = (capability: Capability, fallback: string) =>
  capability.status === 'available' ? undefined : (capability.reason ?? fallback);

export function getSyncConfigEditorCapabilities(capabilities: InstanceCapabilities) {
  const canEdit = capabilities.editSyncConfig.status === 'available';
  const canValidate = canEdit && capabilities.validateSyncConfig.status === 'available';
  const canDeploy = canValidate && capabilities.deploySyncConfig.status === 'available';
  const editReason = unavailableReason(capabilities.editSyncConfig, 'Editing is unavailable for this instance.');
  const validateReason =
    editReason ?? unavailableReason(capabilities.validateSyncConfig, 'Validation is unavailable for this instance.');
  const deployReason =
    validateReason ?? unavailableReason(capabilities.deploySyncConfig, 'Deployment is unavailable for this instance.');

  return { canEdit, canValidate, canDeploy, editReason, validateReason, deployReason };
}
