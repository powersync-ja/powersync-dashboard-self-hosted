/**
 * @fileoverview Action bar for the Sync Config editor.
 * Displays mode selector and context-sensitive actions based on current mode.
 * @module sync-config/editor/SyncConfigActionBar
 */

import React, { type ReactElement, type ReactNode } from 'react';
import {
  Button,
  ConfirmTooltipButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TooltipButton
} from '@powersync-dashboard/ui';
import type { DiffStyle } from '@powersync-dashboard/ui/monaco';
import {
  Ban,
  CheckCircle,
  ChevronDown,
  CircleArrowRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  SquarePen
} from 'lucide-react';
import type { SyncConfigFormat } from '../../instance-data/InstanceData';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { SyncConfigStatusBadge } from '../../health/sync-config-status/SyncConfigStatusBadge';
import { syncConfigTerm } from '../terminology';
import type { AvailableSources, DiffComparison, EditorMode, SyncConfigSource } from './sync-config-editor.types';
import {
  SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS,
  SYNC_CONFIG_EDITOR_MODE_LABELS,
  SYNC_STREAMS_DOCS_URL
} from './sync-config-editor.constants';
import { TwoHeadedArrow } from './TwoHeadedArrow';
import { getSyncConfigEditorCapabilities } from './sync-config-editor-capabilities';

export interface SyncConfigActionBarProps {
  // --- Mode State ---
  /** Current editor mode */
  mode: EditorMode;

  /** Callback when mode changes */
  onModeChange: (mode: EditorMode) => void;

  /** The format of the content being acted on, for Sync Rules vs Sync Streams wording */
  format: SyncConfigFormat;

  // --- View Mode Props ---
  hasDraft: boolean;

  hasChanges?: boolean;

  /** Currently selected source for view/edit modes */
  selectedSource: SyncConfigSource | null;

  /** Callback when Edit button clicked */
  onEdit: () => void;

  // --- Edit Mode Props ---
  /** Callback when Discard button clicked */
  onDiscard: () => void;

  /** Callback when Validate button clicked */
  onValidate: () => void;

  /** Callback when Deploy button clicked */
  onDeploy: () => void;

  onMigrateSyncRules: () => void;

  /** Whether a validation is running */
  isValidating: boolean;

  /** Whether this editor is deploying */
  isDeploying: boolean;

  /** Whether the instance reports a sync config still deploying */
  isDeploymentInProgress: boolean;

  /** Whether sync rules migration is pending */
  isMigratingSyncRules: boolean;

  // --- Diff Mode Props ---
  /** Current diff display style */
  diffStyle: DiffStyle;

  /** Callback when diff style changes */
  onDiffStyleChange: (style: DiffStyle) => void;

  /** Available sources */
  sources: AvailableSources;

  /** Current diff comparison */
  diffComparison: DiffComparison;

  // --- Common Props ---
  /** Whether fullscreen is active */
  isFullscreen: boolean;

  /** Whether deployed Sync Rules can be migrated */
  canMigrateSyncRules: boolean;

  /** Callback when fullscreen toggled */
  onFullscreenToggle: () => void;

  /** Whether editing actions should be disabled */
  disabled?: boolean;

  /** App-owned actions, shown before the mode menu */
  actions?: ReactNode;

  /** App-owned action in place of Deploy, for an instance that takes its sync config some other way */
  deployAction?: ReactNode;
}

/**
 * Action bar component with mode-specific controls.
 *
 * Layout by mode:
 * - View: [Fullscreen] [Edit] ... [Selected Source label] ... [Mode: Viewing]
 * - Edit: [Fullscreen] [Discard] ... [Selected Source label] ... [Validate] [Deploy] [Mode: Editing]
 *
 * A `deployAction` takes Deploy's place.
 * - Diff: [Fullscreen] [Inline/Side-by-side] ... [Original Source label] <-> [Modified Source label] ... [Mode: Comparing]
 */
export function SyncConfigActionBar({
  mode,
  format,
  hasDraft,
  hasChanges,
  onModeChange,
  selectedSource,
  onEdit,
  onDiscard,
  onValidate,
  onDeploy,
  isValidating,
  isDeploying,
  isDeploymentInProgress,
  isMigratingSyncRules,
  diffStyle,
  onDiffStyleChange,
  sources,
  diffComparison,
  isFullscreen,
  canMigrateSyncRules,
  onFullscreenToggle,
  onMigrateSyncRules,
  disabled = false,
  actions,
  deployAction
}: SyncConfigActionBarProps): ReactElement {
  const { capabilities } = useInstanceData();
  const syncStreamsOrRulesText = syncConfigTerm(format);

  // Unknown never implies support: a capability still loading holds its action disabled.
  const { canValidate, canDeploy, editReason, validateReason, deployReason } =
    getSyncConfigEditorCapabilities(capabilities);

  const hasDeployed = Boolean(sources.deployed);
  const showMigrateButton = canMigrateSyncRules && hasDeployed && mode === 'view';

  const renderLeftActions = (): ReactElement => {
    return (
      <div className="flex items-center gap-2">
        {/* Fullscreen Toggle */}
        <TooltipButton
          tooltip={<p>{isFullscreen ? 'Exit full screen' : 'Enter full screen'}</p>}
          delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}
          variant={isFullscreen ? 'outline' : 'ghost'}
          size="sm"
          onClick={onFullscreenToggle}
          disabled={!isFullscreen && disabled}
          aria-label={isFullscreen ? undefined : 'Enter full screen'}>
          {isFullscreen ? (
            <>
              <Minimize2 />
              Exit full screen
            </>
          ) : (
            <Maximize2 />
          )}
        </TooltipButton>

        {/* Mode-specific left actions */}
        {mode === 'view' && (
          <TooltipButton
            tooltip={<p>{editReason || (hasDraft ? 'Continue to edit a draft' : 'Create a new draft')}</p>}
            delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}
            variant="outline"
            size="sm"
            onClick={onEdit}
            disabled={disabled}
            className={'relative'}>
            {hasChanges && <UnsavedDraftDot />}
            <SquarePen />
            Edit{hasDraft ? ' Draft' : ''}
          </TooltipButton>
        )}

        {mode === 'edit' && (
          <ConfirmTooltipButton
            size={'sm'}
            label={'Discard Draft'}
            icon={<Ban />}
            confirmationText={'Click again to confirm deletion'}
            variant={'outline'}
            confirmVariant={'destructive'}
            onConfirm={onDiscard}
            disabled={disabled}
          />
        )}

        {showMigrateButton && (
          <TooltipButton
            tooltip={
              <p>
                <a
                  className="underline cursor-pointer hover:no-underline inline-flex items-center gap-1"
                  href={SYNC_STREAMS_DOCS_URL}
                  rel="noopener noreferrer"
                  target="_blank">
                  What are Sync Streams? <ExternalLink className="size-3.5" />
                </a>
              </p>
            }
            delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}
            variant="outline"
            size="sm"
            onClick={onMigrateSyncRules}
            loading={isMigratingSyncRules}
            loadingText="Migrating..."
            disabled={disabled || isMigratingSyncRules}>
            Migrate to Sync Streams
          </TooltipButton>
        )}

        {mode === 'diff' && (
          <Select
            value={diffStyle}
            onValueChange={(value) => onDiffStyleChange(value as DiffStyle)}
            disabled={disabled}>
            <SelectTrigger className="w-36 h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="inline">Inline</SelectItem>
              <SelectItem value="side-by-side">Side by Side</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
    );
  };

  const renderCenterContent = (): ReactElement | null => {
    if (mode === 'view' && (isDeploying || isDeploymentInProgress)) {
      return (
        <div className={'flex items-center gap-2'}>
          <h3>Deploying {syncStreamsOrRulesText}</h3>
        </div>
      );
    }

    if (selectedSource) {
      const deployedStatus = selectedSource.metadata?.type === 'deployed' ? selectedSource.metadata.status : null;
      return (
        <div className={'flex items-center gap-2'}>
          <h3>{selectedSource.label}</h3>
          {deployedStatus && <SyncConfigStatusBadge status={deployedStatus} />}
        </div>
      );
    }

    // Empty div to maintain grid structure
    return <div />;
  };

  const renderRightActions = (): ReactElement => {
    return (
      <div className="flex items-center gap-2">
        {/* Edit mode: Validate and Deploy buttons */}
        {mode === 'edit' && (
          <>
            <TooltipButton
              tooltip={<p>{validateReason || `Validate ${syncStreamsOrRulesText} syntax and configuration`}</p>}
              delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}
              variant="outline"
              size="sm"
              onClick={onValidate}
              disabled={disabled || isValidating || !canValidate}>
              <CheckCircle />
              {isValidating ? 'Validating...' : 'Validate'}
            </TooltipButton>

            {deployAction ?? (
              <TooltipButton
                tooltip={<p>{deployReason || `Validate and Deploy these ${syncStreamsOrRulesText}`}</p>}
                delayDuration={SYNC_CONFIG_ACTION_TOOLTIP_DELAY_MS}
                size="sm"
                onClick={onDeploy}
                disabled={disabled || !canDeploy}
                loading={isDeploying}
                loadingText={'Deploying...'}>
                <CircleArrowRight />
                Deploy
              </TooltipButton>
            )}
          </>
        )}

        {actions}

        {/* Mode dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" disabled={disabled}>
              {SYNC_CONFIG_EDITOR_MODE_LABELS[mode]}
              <ChevronDown className="ml-1" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onModeChange('view')} className={mode === 'view' ? 'bg-accent' : ''}>
              {SYNC_CONFIG_EDITOR_MODE_LABELS['view']}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onModeChange('edit')} className={mode === 'edit' ? 'bg-accent' : ''}>
              {SYNC_CONFIG_EDITOR_MODE_LABELS['edit']}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onModeChange('diff')}
              className={mode === 'diff' ? 'bg-accent' : ''}
              disabled={!(hasDraft && hasDeployed)}>
              {SYNC_CONFIG_EDITOR_MODE_LABELS['diff']}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  if (mode === 'diff') {
    const originalSource = sources.byId[diffComparison.original];
    const modifiedSource = sources.byId[diffComparison.modified];

    return (
      <div
        data-testid="sync-config-action-bar"
        className="grid grid-cols-[auto_1fr_auto_1fr_auto] items-center gap-4 h-14 px-6 rounded-t-lg border-b border-border bg-background">
        <div>{renderLeftActions()}</div>
        <div className="flex items-center justify-end">
          <h3 className="font-medium">{originalSource?.label ?? 'Original'}</h3>
        </div>
        <div className="flex items-center justify-center">
          <TwoHeadedArrow className="text-muted-foreground shrink-0" width={64} height={20} />
        </div>
        <div className="flex items-center justify-start">
          <h3 className="font-medium">{modifiedSource?.label ?? 'Modified'}</h3>
        </div>
        <div className="justify-self-end">{renderRightActions()}</div>
      </div>
    );
  }

  return (
    <div
      data-testid="sync-config-action-bar"
      className="grid grid-cols-[1fr_auto_1fr] items-center h-14 px-6 rounded-t-lg border-b border-border bg-background">
      <div className="justify-self-start">{renderLeftActions()}</div>
      {renderCenterContent()}
      <div className="justify-self-end">{renderRightActions()}</div>
    </div>
  );
}

const UnsavedDraftDot = () => {
  return <div className={'h-2 w-2 rounded-full bg-unsaved-dot pointer-events-none'} />;
};
