/**
 * @fileoverview The Reprocess maintenance action
 * @module reprocess/ReprocessAction
 */

import { ConfirmTooltipButton, TooltipButton } from '@powersync-dashboard/ui';
import type { ReactElement } from 'react';
import { useInstanceData } from '../instance-data/InstanceDataProvider';
import { SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS } from '../sync-config/editor/sync-config-editor.constants';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import { useReprocess } from './useReprocess';

/**
 * Explains Reprocess and offers it behind a confirming second click. The app places it in its own
 * maintenance card, alongside any actions only that app has.
 */
export function ReprocessAction(): ReactElement {
  const { instanceId } = useInstanceData();
  const syncConfigFormat = useSyncConfigFormat();
  const { canReprocess, unavailableReason, isReprocessing, reprocess } = useReprocess();
  const term = syncConfigTerm(syncConfigFormat);
  const isActionHeld = !canReprocess || isReprocessing;

  const handleConfirm = () => {
    void reprocess();
  };

  return (
    <div className="flex justify-between gap-4">
      <p className="text-sm text-muted-foreground w-[80%]">
        Reprocessing rebuilds the sync buckets from the source database under the active {term}. All clients re-sync
        their data from the rebuilt buckets, and new clients sync only the data they need. This is equivalent to
        deploying a {term} change.
      </p>
      {isActionHeld ? (
        <TooltipButton
          variant="outline"
          disabled
          loading={isReprocessing}
          loadingText="Reprocessing..."
          tooltip={unavailableReason && <p>{unavailableReason}</p>}
          delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}>
          Reprocess
        </TooltipButton>
      ) : (
        <ConfirmTooltipButton
          key={instanceId}
          label="Reprocess"
          variant="outline"
          confirmVariant="destructive"
          confirmationText="Click again to confirm reprocessing"
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}
