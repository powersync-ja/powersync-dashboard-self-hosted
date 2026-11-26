import type { PowerSyncCredentials, SyncOptions } from '@powersync/web';

type CheckpointMode = NonNullable<SyncOptions['checkpointMode']>;

/** The route a service with checkpoint requests serves. Older services have no route there and answer 404. */
const CHECKPOINT_REQUEST_PATH = '/sync/checkpoint-request';

/** Shown by DevTools when "Sync now" is used against a service that cannot confirm checkpoints. */
export const LEGACY_CHECKPOINTS_MESSAGE =
  "This instance runs a PowerSync Service version older than 1.24.0, which can't confirm checkpoints.";

/**
 * Which checkpoint mode this instance can serve. Checkpoint requests, which DevTools' "Sync now"
 * relies on, need PowerSync service 1.24.0 or later, and nothing tells a client the service version.
 * So the route is probed with an empty body: a service that has it rejects the body, an older one has
 * no route and answers 404. Anything else, a failed request included, keeps request mode so that
 * connecting reports its own error.
 */
export async function detectCheckpointMode(credentials: PowerSyncCredentials): Promise<CheckpointMode> {
  try {
    const response = await fetch(`${credentials.endpoint.replace(/\/+$/, '')}${CHECKPOINT_REQUEST_PATH}`, {
      method: 'POST',
      headers: { Authorization: `Token ${credentials.token}`, 'Content-Type': 'application/json' },
      body: '{}'
    });
    return response.status === 404 ? 'legacy' : 'requests';
  } catch {
    return 'requests';
  }
}
