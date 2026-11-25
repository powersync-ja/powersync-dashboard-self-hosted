import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  InlineCode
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
}

/** Explains why Deploy is unavailable and how Sync Config gets to the Service instead. */
export function SyncConfigManagementNote({ management }: SyncConfigManagementNoteProps) {
  if (management === 'api') {
    return null;
  }
  if (management === 'config') {
    return (
      <Alert>
        <Info />
        <AlertDescription>
          <Collapsible className="w-full">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <p>
                <span className="font-medium text-foreground">
                  Defined in the Service configuration (config-managed).
                </span>{' '}
                To apply a draft, copy its YAML to where your Service configuration defines Sync Config. Then restart
                the Service.
              </p>
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground hover:text-foreground [&[data-state=open]>svg]:rotate-180"
                  aria-label="How to Deploy From the Dashboard">
                  <ChevronDown />
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent>
              <p className="pt-2">
                To deploy from the dashboard instead, remove the Sync Config from the Service configuration and restart
                the Service. It then accepts Sync Config deployments through its API. See <DocsLink />.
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
