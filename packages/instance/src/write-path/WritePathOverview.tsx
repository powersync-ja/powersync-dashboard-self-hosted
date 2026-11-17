/**
 * @fileoverview The Write Path diagram and the sentence that introduces the pickers below it
 * @module write-path/WritePathOverview
 */

import writePathOverviewDiagram from '@powersync/docs-content/images/write-path-overview.png';
import { Card } from '@powersync-dashboard/ui';
import { ExternalLink } from 'lucide-react';
import { WRITE_PATH_OVERVIEW_DOCS_URL } from './write-backends';

export function WritePathOverview() {
  return (
    <>
      <Card density="flush" className="w-full max-w-4xl overflow-hidden">
        {/*
          The diagram is a light-only PNG with its white background baked in. In dark mode, invert it
          and turn the hue back 180° so its colours keep their meaning, then screen-blend away the
          black background it ends up with, so it sits on the card. Replace with a dark variant once
          the docs publish one.
        */}
        <div className="bg-white dark:bg-card">
          <img
            src={writePathOverviewDiagram}
            alt="The Write Path: your app writes locally, the SDK uploads the changes to your backend, your backend applies them to your database, and PowerSync syncs the result back."
            className="w-full dark:mix-blend-screen dark:hue-rotate-180 dark:invert"
          />
        </div>
      </Card>
      <p className="text-sm text-muted-foreground">
        To handle writes, you build a backend that applies uploaded changes to your database, and connect your app to
        it. Pick your stack to see what each part takes.{' '}
        <a
          className="inline-flex items-center gap-1 underline hover:text-foreground"
          href={WRITE_PATH_OVERVIEW_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer">
          Write Path Overview <ExternalLink className="size-3.5" />
        </a>
      </p>
    </>
  );
}
