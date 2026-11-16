import type { SyncConfigEditor } from '@powersync-dashboard/instance/sync-config-editor';
import {
  Button,
  cn,
  copyToClipboard,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  TooltipButton
} from '@powersync-dashboard/ui';
import { ChevronDown, Copy, Download } from 'lucide-react';
import { toast } from 'sonner';
import { downloadYaml } from './sync-config-export';

/** Matches the editor's own action tooltips. */
const TOOLTIP_DELAY_MS = 300;

interface SyncConfigExportActionsProps {
  editor: SyncConfigEditor;
  /** `default` when exporting is how Sync Config reaches the Service, in place of Deploy */
  variant?: 'default' | 'outline';
}

/**
 * Copy YAML, with Download YAML in its menu, for a draft that reaches the Service by hand. Both take
 * the draft including edits not yet saved.
 */
export function SyncConfigExportActions({ editor, variant = 'default' }: SyncConfigExportActionsProps) {
  const handleCopy = () => {
    // Handed over as a promise: Safari only copies within the click, before any await.
    void copyToClipboard(editor.flushDraft(), () => {
      toast.success('YAML copied', { description: 'Paste it into the Service configuration.' });
    });
  };

  const handleDownload = async () => {
    downloadYaml(await editor.flushDraft());
  };

  return (
    <div className="flex items-center">
      <TooltipButton
        variant={variant}
        size="sm"
        className="rounded-r-none"
        disabled={editor.isLoading}
        tooltip={<p>Copies the draft, ready for the Service configuration</p>}
        delayDuration={TOOLTIP_DELAY_MS}
        onClick={handleCopy}>
        <Copy />
        Copy YAML
      </TooltipButton>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={variant}
            size="icon-sm"
            className={cn('w-7 rounded-l-none border-l', variant === 'default' && 'border-primary-foreground/25')}
            disabled={editor.isLoading}
            aria-label="More Export Options">
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => void handleDownload()}>
            <Download />
            Download YAML
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
