import type { ReactNode } from 'react';

interface PageSectionProps {
  /** Section heading, in Title Case */
  title: string;
  /** One line on what the section holds, in sentence case */
  description?: ReactNode;
  /** Rendered beside the title, for a status icon */
  aside?: ReactNode;
  /** Rendered at the right-hand end of the heading row, for a button */
  action?: ReactNode;
  children: ReactNode;
}

/** A headed block of a page: a title, one line on what the block holds, then its content. */
export function PageSection({ title, description, aside, action, children }: PageSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{title}</h2>
            {aside}
          </div>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
