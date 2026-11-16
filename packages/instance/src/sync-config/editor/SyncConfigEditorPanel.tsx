/**
 * @fileoverview The Sync Config editor: action bar, YAML editor, validation and status
 * @module sync-config/editor/SyncConfigEditorPanel
 *
 * The page around it (title, layout, navigation blocking) belongs to the app.
 */

import {
  cn,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  ScrollArea,
  UnsavedChangesDialog
} from '@powersync-dashboard/ui';
import type { DiffStyle, IStandaloneCodeEditor } from '@powersync-dashboard/ui/monaco';
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { useInstanceData } from '../../instance-data/InstanceDataProvider';
import { detectSyncConfigFormat } from '../data/sync-config-format';
import { syncConfigTerm } from '../terminology';
import { SyncConfigValidationDialog } from '../validation/SyncConfigValidationDialog';
import { ValidationErrors } from '../validation/ValidationErrors';
import { SyncConfigMonacoDiffEditor } from './monaco/SyncConfigMonacoDiffEditor';
import { SyncConfigMonacoEditor } from './monaco/SyncConfigMonacoEditor';
import type { EditorMode } from './sync-config-editor.types';
import { SyncConfigActionBar } from './SyncConfigActionBar';
import { SyncConfigStatusBar } from './SyncConfigStatusBar';
import type { SyncConfigDeployOptions, SyncConfigEditor } from './useSyncConfigEditor';

export interface SyncConfigEditorPanelProps {
  /** The editor's state and actions, from `useSyncConfigEditor` */
  editor: SyncConfigEditor;
  /** App-owned actions for the action bar, shown before the mode menu */
  actions?: ReactNode;
  /** App-owned action in place of Deploy, for an instance that isn't deployed from the Dashboard */
  deployAction?: ReactNode;
}

/** Shows and edits an instance's sync config. Grid layout keeps Monaco from overflowing. */
export function SyncConfigEditorPanel({ editor, actions, deployAction }: SyncConfigEditorPanelProps): ReactElement {
  const { capabilities, track } = useInstanceData();
  const syncStreamsOrRules = syncConfigTerm(editor.format);
  // A result keeps naming the content it was produced for, whichever mode is shown now.
  const validatedContent = editor.validationResult?.content;
  const validationFormat = validatedContent === undefined ? editor.format : detectSyncConfigFormat(validatedContent);
  const canEdit = capabilities.editSyncConfig.status === 'available';
  const [isMigrationConfirmationOpen, setIsMigrationConfirmationOpen] = useState(false);
  const [isValidationPanelOpen, setIsValidationPanelOpen] = useState(false);
  // Asks before deploying sync config that failed validation.
  const [isValidationDialogOpen, setIsValidationDialogOpen] = useState(false);
  const [diffStyle, setDiffStyle] = useState<DiffStyle>('side-by-side');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const editorRef = useRef<IStandaloneCodeEditor | null>(null);

  // Escape leaves full screen.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const handleValidate = async () => {
    const outcome = await editor.validate(editorRef.current?.getValue());
    if (outcome.status === 'validated') {
      setIsValidationPanelOpen(true);
    }
  };

  const handleDeploy = async (options?: SyncConfigDeployOptions) => {
    const outcome = await editor.deploy(options);
    if (outcome.status === 'needs-confirmation') {
      setIsValidationDialogOpen(true);
    } else if (outcome.status === 'deployed') {
      setIsValidationDialogOpen(false);
      setIsValidationPanelOpen(false);
    }
  };

  const handleDismissValidation = () => {
    setIsValidationPanelOpen(false);
    editor.dismissValidation();
  };

  const handleEdit = () => {
    if (!canEdit) {
      return;
    }
    track?.({ name: 'sync-config-edit' });
    editor.setMode('edit');
  };

  const handleDiscard = () => {
    if (!canEdit) {
      return;
    }
    track?.({ name: 'sync-config-discard' });
    void editor.discardDraft();
  };

  const handleModeChange = async (mode: EditorMode) => {
    if (!canEdit && mode !== 'view') {
      return;
    }
    if (editor.mode === 'edit' && mode !== 'edit') {
      await editor.flushDraft();
    }
    editor.setMode(mode);
  };

  const handleConfirmedMigrateSyncRules = async () => {
    const outcome = await editor.migrateSyncRules();
    if (outcome.status !== 'skipped') {
      // A migration that couldn't complete says why in the validation panel.
      setIsValidationPanelOpen(outcome.status === 'incomplete');
    }
  };

  const handleMigrateSyncRules = () => {
    if (!canEdit) {
      return;
    }
    if (editor.hasDraft) {
      setIsMigrationConfirmationOpen(true);
      return;
    }
    void handleConfirmedMigrateSyncRules();
  };

  const originalSource = editor.sources.byId[editor.diffComparison.original];
  const modifiedSource = editor.sources.byId[editor.diffComparison.modified];
  const isValidationShown = isValidationPanelOpen && editor.validationResult !== null;

  const placeholderText = editor.isLoading
    ? 'Loading...'
    : editor.mode == 'view' && !editor.hasDeployed
      ? `There are no ${syncStreamsOrRules} currently deployed. Select 'Edit' to define ${syncStreamsOrRules}.`
      : undefined;

  return (
    <>
      {isFullscreen && <div className={'fixed inset-0 z-50 bg-black/50'} />}
      <div
        data-state={isFullscreen ? 'open' : 'closed'}
        className={cn(
          'flex flex-col bg-card rounded-lg border border-border',
          !isFullscreen
            ? 'h-full'
            : 'fixed inset-12 z-50 shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 group-has-data-[banner=open]/content:mb-[200px]'
        )}>
        <SyncConfigActionBar
          mode={editor.mode}
          format={editor.format}
          hasDraft={editor.hasDraft}
          hasChanges={editor.hasChanges}
          sources={editor.sources}
          selectedSource={editor.selectedSource}
          diffComparison={editor.diffComparison}
          isDeploying={editor.isDeploying}
          isDeploymentInProgress={editor.isDeploymentInProgress}
          isValidating={editor.isValidating}
          isMigratingSyncRules={editor.isMigratingSyncRules}
          diffStyle={diffStyle}
          isFullscreen={isFullscreen}
          canMigrateSyncRules={editor.canMigrateSyncRules}
          disabled={editor.isLoading || !canEdit}
          actions={actions}
          deployAction={deployAction}
          onEdit={handleEdit}
          onModeChange={handleModeChange}
          onDeploy={() => void handleDeploy()}
          onValidate={() => void handleValidate()}
          onDiscard={handleDiscard}
          onDiffStyleChange={setDiffStyle}
          onFullscreenToggle={() => setIsFullscreen(!isFullscreen)}
          onMigrateSyncRules={handleMigrateSyncRules}
        />

        <ResizablePanelGroup direction="vertical">
          <ResizablePanel defaultSize={isValidationShown ? 60 : 100} minSize={30}>
            <div className="h-full w-full min-w-0">
              {editor.mode === 'diff' ? (
                <SyncConfigMonacoDiffEditor
                  readOnly={!canEdit}
                  mode={diffStyle}
                  onModifiedChange={editor.saveDraft}
                  original={originalSource?.content}
                  modified={modifiedSource?.content}
                />
              ) : (
                <SyncConfigMonacoEditor
                  editorRef={editorRef}
                  placeholder={placeholderText}
                  value={editor.displayContent}
                  readOnly={editor.mode === 'view' || !canEdit}
                  onChange={editor.saveDraft}
                />
              )}
            </div>
          </ResizablePanel>

          {isValidationShown && (
            <>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={40} minSize={10} maxSize={50}>
                <ScrollArea className={'h-full'}>
                  <div className="p-4 border-t border-border">
                    <ValidationErrors
                      format={validationFormat}
                      validationResult={editor.validationResult}
                      onDismiss={handleDismissValidation}
                    />
                  </div>
                </ScrollArea>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>

        <SyncConfigStatusBar
          mode={editor.mode}
          isSaving={editor.isSaving}
          isDeploying={editor.isDeploying}
          isFullscreen={isFullscreen}
          lastSavedAt={editor.lastSavedAt}
          lastDeployedAt={editor.lastDeployedAt}
        />
      </div>

      <SyncConfigValidationDialog
        open={isValidationDialogOpen}
        format={validationFormat}
        onOpenChange={setIsValidationDialogOpen}
        validationResult={editor.validationResult}
        onContinueEditing={() => setIsValidationDialogOpen(false)}
        onDeployAnyway={() => void handleDeploy({ skipValidation: true })}
        isDeploying={editor.isDeploying}
      />

      <UnsavedChangesDialog
        open={isMigrationConfirmationOpen}
        onOpenChange={setIsMigrationConfirmationOpen}
        title="Discard Draft and Migrate"
        description={
          'You have an existing draft, any changes will be discarded when migrating to Sync Streams, are you sure you want to continue?'
        }
        primaryLabel="Discard and Migrate"
        secondaryLabel="View Draft"
        discardLabel="Cancel"
        onPrimary={() => void handleConfirmedMigrateSyncRules()}
        onSecondary={() => editor.setMode('edit')}
      />
    </>
  );
}
