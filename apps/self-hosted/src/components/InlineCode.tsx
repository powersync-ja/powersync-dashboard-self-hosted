import type { ReactNode } from 'react';

interface InlineCodeProps {
  children: ReactNode;
}

/** A configuration key, variable or path inside running text. */
export function InlineCode({ children }: InlineCodeProps) {
  return <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">{children}</code>;
}
