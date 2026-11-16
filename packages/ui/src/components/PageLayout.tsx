import { Button } from './shadcn/button';
import { ExternalLink, FileText } from 'lucide-react';
import type { ReactNode } from 'react';

interface PageLayoutProps {
  /** Page title, in Title Case */
  title: string;
  /** One-line explanation shown under the title, in sentence case */
  description: string;
  /** Docs page for this feature, rendered as a Docs button on the far right */
  docsUrl: string;
  children: ReactNode;
}

/** Instance page shell: a title row with a Docs link on the far right, a separator, and full-width content below. */
export function PageLayout({ title, description, docsUrl, children }: PageLayoutProps) {
  return (
    <div className="flex flex-col min-h-full bg-background">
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
      <div className="flex flex-1 flex-col gap-6 p-6">{children}</div>
    </div>
  );
}
