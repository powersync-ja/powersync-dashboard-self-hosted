import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  RelativeTime
} from '@powersync-dashboard/ui';
import { ChevronDown, ExternalLink, Info, TriangleAlert } from 'lucide-react';
import { UPDATE_SYNC_CONFIG_DOCS_URL } from '~/config/docs-links';
import type { SyncConfigManagement } from '~/service/service-status';

const DocsLink = () => (
  <a
    className="inline-flex items-center gap-1 underline hover:text-foreground"
    href={UPDATE_SYNC_CONFIG_DOCS_URL}
    target="_blank"
    rel="noopener noreferrer">
    Update Sync Streams
    <ExternalLink className="size-3" />
  </a>
);

interface SyncConfigManagementNoteProps {
  management: SyncConfigManagement;
  /** What the instance calls its Sync Config, `Sync Streams` or `Sync Rules` */
  term: string;
  /** When the current draft was copied or downloaded, or `null` when it hasn't been since it changed */
  draftExportedAt?: Date | null;
}

/**
 * Explains why Deploy is unavailable and how Sync Config gets to the Service instead, and, once the
 * draft is exported, that it is waiting for the Service to run it.
 */
export function SyncConfigManagementNote({ management, term, draftExportedAt = null }: SyncConfigManagementNoteProps) {
  if (management === 'api') {
    return null;
  }
  if (management === 'config') {
    return (
      <Alert>
        <Info />
        <AlertDescription>
          <Collapsible className="w-full">
            <div className="flex items-start justify-between gap-x-4">
              <p className="min-w-0 flex-1">
                <span className="font-medium text-foreground">
                  Your {term} are defined in your PowerSync Service configuration (config-managed).
                </span>{' '}
                {draftExportedAt ? (
                  <>
                    Draft exported <RelativeTime timestamp={draftExportedAt} />. Update your Sync Config with it, then
                    restart the Service. This draft clears when the Service runs it.
                  </>
                ) : (
                  <>
                    Draft changes to your {term} in the editor below, then copy the YAML to where your Service
                    configuration defines its Sync Config and restart the Service.
                  </>
                )}
              </p>
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="shrink-0 text-muted-foreground hover:text-foreground [&[data-state=open]>svg]:rotate-180"
                  aria-label="How to Deploy From the Dashboard">
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
              <p className="pt-2">
                To deploy your {term} from this page instead, remove your Sync Config from your Service configuration
                and restart the Service. It then accepts Sync Config deployments through its API. See <DocsLink />.
              </p>
            </CollapsibleContent>
          </Collapsible>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert>
      <TriangleAlert />
      <AlertTitle>Deploy Unavailable</AlertTitle>
      <AlertDescription className="space-y-2">
        <p>
          The PowerSync Service didn’t report whether its Sync Config is managed in its configuration or through its
          API, so the dashboard won’t deploy it. You can still edit, validate and compare a draft, and copy or download
          its YAML.
        </p>
        <p>
          See <DocsLink />.
        </p>
      </AlertDescription>
    </Alert>
  );
}
