import { cn, CopyButton } from '@powersync-dashboard/ui';
import React from 'react';

export type ValidationLevel = 'error' | 'warning' | 'success';

const statusStyles = {
  error: 'bg-destructive/10 text-destructive border-destructive/30',
  warning: 'bg-warning/10 text-warning border-warning/30',
  success: 'bg-success/10 text-success border-success/30'
};

export interface ValidationBoxProps {
  title: string;
  items?: string[];
  level: ValidationLevel;
  dismissButton: React.ReactNode;
}
/**
 * A single validation box displaying a title and list of validation messages.
 */
export const ValidationBox: React.FC<ValidationBoxProps> = ({ title, level, dismissButton, items = [] }) => {
  const allText = items.join('\n');
  const showCopyButton = items.length > 0;

  return (
    <div className={cn('relative p-3 rounded-md text-sm border', statusStyles[level])}>
      <div className="absolute top-1 right-2 flex items-center">
        {showCopyButton && (
          <CopyButton
            variant="ghost"
            className="hover:bg-accent hover:text-inherit dark:hover:bg-accent/10"
            size="icon"
            iconOnly={true}
            text={allText}
          />
        )}
        {dismissButton}
      </div>
      <div className="pr-16">
        <div>
          <strong>{title}</strong>
        </div>
        <div className="ml-4 mt-2 space-y-2">
          {items.map((item) => (
            <div
              key={item}
              className="rounded border border-border bg-muted/30 p-3 transition-colors hover:bg-muted/50">
              <pre className="text-xs whitespace-pre-wrap font-mono leading-relaxed overflow-auto text-foreground">
                {item}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
