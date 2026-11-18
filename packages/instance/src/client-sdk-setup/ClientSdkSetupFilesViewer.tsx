import { CopyButton, cn, Tabs, TabsContent, TabsList, TabsTrigger } from '@powersync-dashboard/ui';
import { MonacoCodeViewer } from '@powersync-dashboard/ui/monaco';
import { useState } from 'react';
import type { ClientSdkSetupFile } from './client-sdk-setup-files';

/**
 * How tall the viewer is:
 * - `content` sizes to the code, up to a cap.
 * - `fixed` is always the capped height, however short the code, so switching files never resizes the page.
 * - `fill` stretches to the height the parent leaves, like a page's editor.
 */
export type ClientSdkSetupFilesViewerHeight = 'content' | 'fixed' | 'fill';

interface ClientSdkSetupFilesViewerProps {
  files: ClientSdkSetupFile[];
  defaultFileId?: ClientSdkSetupFile['id'];
  height?: ClientSdkSetupFilesViewerHeight;
}

/** The setup files as tabs, each with a copy button. */
export function ClientSdkSetupFilesViewer({
  files,
  defaultFileId,
  height = 'content'
}: ClientSdkSetupFilesViewerProps) {
  const shouldFillHeight = height === 'fill';
  const initialFileId = defaultFileId && files.some((file) => file.id === defaultFileId) ? defaultFileId : files[0]?.id;

  const [selectedFileId, setSelectedFileId] = useState<string | undefined>(initialFileId);

  if (!initialFileId || files.length === 0) {
    return null;
  }

  const activeFileId = files.some((file) => file.id === selectedFileId) ? selectedFileId : initialFileId;
  const activeFile = files.find((file) => file.id === activeFileId) ?? files[0]!;

  return (
    <Tabs value={activeFileId} onValueChange={setSelectedFileId} className={cn('w-full', shouldFillHeight && 'flex-1')}>
      <div
        className={cn('flex flex-col rounded-md border overflow-hidden bg-background', shouldFillHeight && 'flex-1')}>
        <div className="border-b bg-muted/40 px-3 py-1 flex items-center justify-between gap-3">
          <TabsList className="bg-transparent h-auto p-0 gap-1" variant={'line'}>
            {files.map((file) => (
              <TabsTrigger
                key={file.id}
                value={file.id}
                className="border border-transparent px-4 py-2 text-xs text-muted-foreground hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-none">
                {file.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <CopyButton text={activeFile.code} iconOnly className="shrink-0" variant="ghost" size="sm" />
        </div>

        {files.map((file) => (
          <TabsContent
            key={file.id}
            value={file.id}
            className={cn(
              'mt-0',
              shouldFillHeight && 'relative min-h-80',
              // Holds the viewer's height while Monaco loads, matching the skeleton, so it never grows on mount.
              height === 'fixed' && 'h-[min(400px,calc(100svh-26rem))]'
            )}>
            {shouldFillHeight ? (
              // Positioned out of the flow so the code never stretches the page; the tab takes its height from the layout.
              <MonacoCodeViewer
                className="absolute inset-0 border-0 rounded-none"
                code={file.code}
                language={file.language}
                filename={file.filename}
                shouldFillContainer
              />
            ) : (
              // Capped to what the viewport leaves under a drawer's header, controls and this tab bar
              // (about 25rem together, with some room to spare), so the code scrolls inside the viewer.
              <MonacoCodeViewer
                className="border-0 rounded-none max-h-[calc(100svh-26rem)]"
                code={file.code}
                language={file.language}
                filename={file.filename}
                maxHeight={400}
                minHeight={height === 'fixed' ? 400 : 180}
              />
            )}
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}
