/**
 * @fileoverview How the Write Path works: the two parts a person sets up, and the diagram
 * @module write-path/WritePathOverview
 *
 * The page has one diagram. It shows the general Write Path until a Write Backend the docs draw
 * (Reference Implementation, Supabase Edge Function) is picked, then that backend's version. Picking any
 * other backend brings the general one back.
 */

import { ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { StepNumber } from './StepNumber';
import { getWriteBackendConfig, WRITE_PATH_OVERVIEW_DOCS_URL, type WriteBackend } from './write-backends';
import { WritePathDiagram } from './WritePathDiagram';
import { writePathOverviewDiagram } from './write-path-diagrams';

const OVERVIEW_DIAGRAM = {
  src: writePathOverviewDiagram,
  alt: 'The Write Path: your app writes locally, and the SDK queues each mutation and calls your uploadData() function, which sends it to your backend. Your backend applies it to your source database, and PowerSync syncs the result back.'
};

interface WritePathOverviewProps {
  writeBackend: WriteBackend | undefined;
}

export function WritePathOverview({ writeBackend }: WritePathOverviewProps) {
  const backend = writeBackend ? getWriteBackendConfig(writeBackend) : undefined;
  const diagram = backend?.diagram ?? OVERVIEW_DIAGRAM;

  return (
    <>
      <section aria-labelledby="write-path-overview-title" className="flex flex-col gap-3">
        <h2 id="write-path-overview-title" className="text-base font-medium">
          How the Write Path Works
        </h2>
        <p className="text-sm text-muted-foreground">
          PowerSync syncs data from your source database to your app’s local SQLite database. Your app writes to that
          local database, and the PowerSync SDK queues each mutation for upload.
        </p>
        <p className="text-sm text-muted-foreground">
          Your backend, not PowerSync, applies these mutations to your source database, so your own validation and
          authorization can run before anything is stored. The setup below walks you through the two parts this needs:
        </p>
        <ol className="flex flex-col gap-2 text-sm">
          <WritePathPart number={1} title="A write endpoint in your backend.">
            It applies uploaded mutations to your source database.
          </WritePathPart>
          <WritePathPart
            number={2}
            title={
              <>
                An <code className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">uploadData()</code>{' '}
                function in your app.
              </>
            }>
            The SDK calls it to upload queued mutations to your write endpoint.
          </WritePathPart>
        </ol>
        <a
          className="inline-flex w-fit items-center gap-1 text-sm font-medium underline hover:text-foreground"
          href={WRITE_PATH_OVERVIEW_DOCS_URL}
          target="_blank"
          rel="noopener noreferrer">
          Write Path Overview <ExternalLink className="size-3.5" />
        </a>
      </section>
      <figure className="flex max-w-4xl flex-col gap-2">
        {/* Every diagram is preloaded and the same size, so switching swaps the image in place. */}
        <WritePathDiagram src={diagram.src} alt={diagram.alt} fetchPriority="high" />
        {/* One line either way, so swapping the caption never pushes the cards below it out from under the pointer. */}
        <figcaption className="min-h-5 text-sm text-muted-foreground">
          {backend?.diagram
            ? `The Write Path with the ${backend.label}.`
            : 'The Write Path, from your app’s local database to your source database and back.'}
        </figcaption>
      </figure>
    </>
  );
}

interface WritePathPartProps {
  number: number;
  title: ReactNode;
  children: ReactNode;
}

function WritePathPart({ number, title, children }: WritePathPartProps) {
  return (
    <li className="flex items-start gap-3">
      <StepNumber number={number} />
      {/* Nudged down so the first line of text centres on the badge. */}
      <p className="pt-0.5">
        <span className="font-medium">{title}</span> <span className="text-muted-foreground">{children}</span>
      </p>
    </li>
  );
}
