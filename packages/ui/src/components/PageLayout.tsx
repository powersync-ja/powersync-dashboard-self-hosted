import { Button } from './shadcn/button';
import { cn } from '@/lib/utils';
import { ExternalLink, FileText } from 'lucide-react';
import type { ReactNode } from 'react';

interface PageLayoutProps {
  /** Page title, in Title Case */
  title: string;
  /** One-line explanation shown under the title, in sentence case */
  description: string;
  /** Docs page for this feature, rendered as a Docs button on the far right */
  docsUrl: string;
  /** Fills the viewport and lets the content manage its own scrolling, for a page that is one tool rather than a document. */
  isFittedToViewport?: boolean;
  children: ReactNode;
}

/** Instance page shell: a title row with a Docs link on the far right, a separator, and full-width content below. */
export function PageLayout({ title, description, docsUrl, isFittedToViewport = false, children }: PageLayoutProps) {
  return (
    <div
      className={cn(
        'flex flex-col bg-background',
        isFittedToViewport ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-full'
      )}>
      {/* The text block shrinks and wraps; the Docs button keeps its place at the bottom right. */}
      <div className="flex shrink-0 items-end justify-between gap-4 border-b px-6 py-4">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <a href={docsUrl} target="_blank" rel="noopener noreferrer">
            <FileText data-icon="inline-start" />
            Docs
            <ExternalLink data-icon="inline-end" />
          </a>
        </Button>
      </div>
      <div className={cn('flex flex-1 flex-col gap-6 p-6', isFittedToViewport && 'min-h-0')}>{children}</div>
    </div>
  );
}
