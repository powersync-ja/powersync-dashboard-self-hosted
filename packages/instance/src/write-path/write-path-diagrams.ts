/**
 * @fileoverview The Write Path diagrams from Docs Content, and a preload for a route to start them early
 * @module write-path/write-path-diagrams
 *
 * Kept free of components so the light entry can export the preload: a route loader is not code
 * split, and must not pull in the Write Path guide (and Monaco) to reach it.
 */

import referenceWriteImplementationDiagram from '@powersync/docs-content/images/reference-write-implementation.png';
import supabaseEdgeFunctionDiagram from '@powersync/docs-content/images/supabase-edge-function.png';
import writePathOverviewDiagram from '@powersync/docs-content/images/write-path-overview.png';
import { preload } from 'react-dom';

export { referenceWriteImplementationDiagram, supabaseEdgeFunctionDiagram, writePathOverviewDiagram };

/**
 * Starts downloading the Write Path diagrams. Call it from the Write Endpoint route's loader: routers
 * that preload on intent then fetch them while the person hovers the link. The overview shows
 * first, so it goes at high priority; the Write Backend diagrams show only once one is picked, so
 * they wait behind the page. The browser fetches each URL once, however often this runs.
 */
export function preloadWritePathDiagrams() {
  preload(writePathOverviewDiagram, { as: 'image', fetchPriority: 'high' });
  preload(referenceWriteImplementationDiagram, { as: 'image', fetchPriority: 'low' });
  preload(supabaseEdgeFunctionDiagram, { as: 'image', fetchPriority: 'low' });
}
