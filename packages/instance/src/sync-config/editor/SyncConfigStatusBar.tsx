/**
 * @fileoverview Status bar for the Sync Config editor.
 * Displays contextual messages based on editor mode
 * @module sync-config/editor/SyncConfigStatusBar
 */

import React, { type ReactElement } from 'react';
import { RelativeTime, TimestampInfo } from '@powersync-dashboard/ui';
import type { EditorMode } from './sync-config-editor.types';

export interface SyncConfigStatusBarProps {
  /** Current editor mode */
  mode: EditorMode;

  /** When draft was last saved */
  lastSavedAt: Date | null;

  /** When definitions were last deployed */
  lastDeployedAt: Date | null;

  /** Whether currently saving */
  isSaving: boolean;

  /** Whether this editor is deploying */
  isDeploying: boolean;

  isFullscreen?: boolean;
}

/**
 * Status bar component showing contextual information based on editor mode.
 */
export function SyncConfigStatusBar({
  mode,
  isSaving,
  isDeploying,
  lastSavedAt,
  lastDeployedAt,
  isFullscreen = false
}: SyncConfigStatusBarProps): ReactElement {
  const renderContent = (): ReactElement | null => {
    const isDiffMode = mode === 'diff';
    // View mode shows last deployed timestamp
    if (mode === 'view') {
      if (isDeploying) {
        return <span className="text-sm text-muted-foreground">A deployment is being provisioned...</span>;
      }

      if (lastDeployedAt) {
        return (
          <span className="text-sm text-muted-foreground">
            Deployed at{' '}
            <TimestampInfo className="text-sm text-muted-foreground" utcTimestamp={lastDeployedAt.toISOString()} />
          </span>
        );
      }

      return isFullscreen ? <FullscreenHelpText /> : null;
    }

    // Edit mode shows save status
    if (mode === 'edit' || isDiffMode) {
      if (isSaving) {
        return <span className="text-sm text-muted-foreground animate-pulse">Saving...</span>;
      }

      return (
        <span className="text-sm text-muted-foreground">
          {isDiffMode ? 'Draft ' : ''} Saved locally {lastSavedAt && <RelativeTime timestamp={lastSavedAt} />}
        </span>
      );
    }

    return null;
  };

  return (
    <div
      role="status"
      aria-label="Editor status"
      className="flex items-center gap-2 h-8 px-6 border-t border-border bg-muted/30">
      {isFullscreen && <FullscreenHelpText />}
      {renderContent()}
    </div>
  );
}

const FullscreenHelpText = () => {
  return (
    <span className="text-sm text-muted-foreground">
      Press <kbd className="px-1.5 py-0.5 text-xs font-mono bg-muted rounded border">Esc</kbd> to exit full screen mode.
    </span>
  );
};
