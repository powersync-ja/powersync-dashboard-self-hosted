/**
 * @fileoverview The Self-hosted Dashboard's Sync Config page around the shared editor
 * @module components/sync-config/SyncConfigPage
 *
 * Editing, validation, drafts and deployment come from `@powersync-dashboard/instance`. The page
 * adds what depends on how the Service manages its Sync Config.
 */

import { syncConfigDocsUrl, syncConfigTerm, useSyncConfigFormat } from '@powersync-dashboard/instance';
import { SyncConfigEditorPanel, useSyncConfigEditor } from '@powersync-dashboard/instance/sync-config-editor';
import { Alert, AlertDescription, AlertTitle, PageLayout } from '@powersync-dashboard/ui';
import { CircleAlert } from 'lucide-react';
import { useServiceConnection } from '~/service/ServiceConnection';
import { EmptySyncConfigNote } from './EmptySyncConfigNote';
import { SyncConfigExportActions } from './SyncConfigExportActions';
import { SyncConfigManagementNote } from './SyncConfigManagementNote';
import { useSyncConfigExport } from './useSyncConfigExport';

export function SyncConfigPage() {
  const syncConfigFormat = useSyncConfigFormat();
  const { status } = useServiceConnection();
  const editor = useSyncConfigEditor();
  const { exportedAt, recordExport } = useSyncConfigExport({
    draftContent: editor.draftContent,
    hasReadDraft: !editor.isLoading && !editor.error
  });
  const management = status.syncConfigManagement;
  const term = syncConfigTerm(syncConfigFormat);
  // A failed read is not an empty instance.
  const isAwaitingFirstDeployment =
    !editor.isLoading && !editor.error && !editor.hasDeployed && !editor.isDeploymentInProgress;

  return (
    <PageLayout
      title={term}
      description="Define which data from your source database syncs to which users."
      docsUrl={syncConfigDocsUrl(syncConfigFormat)}>
      <SyncConfigManagementNote management={management} term={term} draftExportedAt={exportedAt} />
      {editor.error && (
        <Alert variant="destructive" role="alert">
          <CircleAlert />
          <AlertTitle>Unable to Load {term}</AlertTitle>
          <AlertDescription>{editor.error.message}</AlertDescription>
        </Alert>
      )}
      {isAwaitingFirstDeployment && <EmptySyncConfigNote />}
      <div className="grid flex-1 grid-cols-1 pb-6">
        {/* Without API deployments, a draft reaches the Service configuration by hand, so exporting it
            is offered while editing. Config-managed Sync Config never deploys from here, so exporting
            takes Deploy's place; an unknown mode keeps Deploy, disabled with its reason. */}
        <SyncConfigEditorPanel
          editor={editor}
          deployAction={
            management === 'config' ? <SyncConfigExportActions editor={editor} onExport={recordExport} /> : undefined
          }
          actions={
            management === 'unknown' && editor.mode === 'edit' ? (
              <SyncConfigExportActions editor={editor} variant="outline" onExport={recordExport} />
            ) : undefined
          }
        />
      </div>
    </PageLayout>
  );
}
