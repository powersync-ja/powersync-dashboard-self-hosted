/**
 * @fileoverview A Write Path diagram from Docs Content, readable in both themes
 * @module write-path/WritePathDiagram
 */

import { Card, cn } from '@powersync-dashboard/ui';

interface WritePathDiagramProps {
  src: string;
  alt: string;
  className?: string;
  /** `high` for a diagram the page opens on, so the browser fetches it before other images */
  fetchPriority?: 'high' | 'low' | 'auto';
}

/**
 * The docs diagrams are light-only PNGs with a white background baked in. The card is white in the
 * light theme, so they sit on it as they are. In dark mode, invert each one and turn the hue back
 * 180° so its colours keep their meaning, then screen-blend away the black background it ends up
 * with. Replace with dark variants once the docs publish them.
 */
export function WritePathDiagram({ src, alt, className, fetchPriority }: WritePathDiagramProps) {
  return (
    <Card density="flush" className={cn('w-full overflow-hidden', className)}>
      {/* The docs draw every diagram at 1600×900; sizing it up front keeps the page from jumping as it loads. */}
      <img
        src={src}
        alt={alt}
        width={1600}
        height={900}
        fetchPriority={fetchPriority}
        className="h-auto w-full dark:mix-blend-screen dark:hue-rotate-180 dark:invert"
      />
    </Card>
  );
}
