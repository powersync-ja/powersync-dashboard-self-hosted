/**
 * Where the dashboard serves the PowerSync DevTools page, the standalone build `uiDistDir()` from
 * `@powersync/diagnostics` points at. The Vite plugin in `./vite.ts` serves it from node_modules in
 * dev and copies it into the build. The Sync Test page loads it in an iframe and hands it a live client
 * over a MessagePort, so the page never imports from the dashboard and the dashboard never imports Vue.
 */
export const DIAGNOSTICS_UI_ROUTE = '/__powersync-diagnostics/';

/** The page itself, named explicitly so no static host has to resolve a directory index. */
export const DIAGNOSTICS_UI_PAGE = `${DIAGNOSTICS_UI_ROUTE}index.html`;

/** The message the page accepts to follow the host's theme (see the diagnostics-ui README). */
export const DIAGNOSTICS_UI_THEME_MESSAGE = 'powersync-diagnostics:theme';
