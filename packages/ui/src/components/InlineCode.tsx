import type { ReactNode } from 'react';

interface InlineCodeProps {
  children: ReactNode;
}

/** Code inside running text, such as a key, a value or a path the copy names. */
export function InlineCode({ children }: InlineCodeProps) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground wrap-anywhere">{children}</code>
  );
}
