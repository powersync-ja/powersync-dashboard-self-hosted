/**
 * @fileoverview The Vite plugin that serves the PowerSync DevTools page inside the dashboard. It runs in
 * Node, when Vite loads its config, so the app never imports this entry; the app reads the route from the
 * main entry instead.
 */

import { DIAGNOSTICS_UI_ROUTE } from '@powersync-dashboard/diagnostics-ui';
import { uiDistDir } from '@powersync/diagnostics';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, normalize, relative, sep } from 'node:path';
import type { PluginOption } from 'vite';

const DIAGNOSTICS_UI_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8'
};

/** The colour tokens the DevTools page reads. It uses the shadcn names, as our theme does. */
const DIAGNOSTICS_UI_THEME_TOKENS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'success',
  'warning',
  'border',
  'input',
  'ring'
];

/**
 * Gives the DevTools page our colours in place of its own greys: a style with our light and dark values
 * for its tokens, read from the dashboard theme so it follows any change there. It goes after the page's
 * stylesheet, so its values win.
 *
 * The page puts `.dark` on a div inside it, not on the root, while Tailwind declares its `--color-*`
 * aliases (such as `--color-border: var(--border)`, which every border reads) on the root. An alias takes
 * its value where it is declared, so inside `.dark` it would still hold the light colour; the dark block
 * declares the aliases again so they take the dark one.
 */
function withDashboardTheme(html: string): string {
  const css = readFileSync(
    createRequire(import.meta.url).resolve('@powersync-dashboard/ui/styles/globals.css'),
    'utf8'
  );
  const block = (selector: string, shouldRedeclareAliases = false) => {
    const body = css.match(new RegExp(`^${selector.replace('.', '\\.')} \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
    const values = DIAGNOSTICS_UI_THEME_TOKENS.flatMap((token) => {
      const value = body.match(new RegExp(`\\s--${token}:\\s*([^;]+);`))?.[1];
      if (!value) {
        return [];
      }
      return shouldRedeclareAliases
        ? [`--${token}: ${value};`, `--color-${token}: var(--${token});`]
        : [`--${token}: ${value};`];
    });
    return `${selector} { ${values.join(' ')} }`;
  };
  return html.replace('</head>', `<style>${block(':root')} ${block('.dark', true)}</style></head>`);
}

/**
 * Serves the PowerSync DevTools page under DIAGNOSTICS_UI_ROUTE: straight from node_modules in dev,
 * copied into the build otherwise. The page is the one `@powersync/diagnostics` ships with its agent
 * (`uiDistDir()`), so the two always come from the same release. It is self-contained and references
 * its assets relatively, so it works from any route. A missing file is a 404 rather than the page,
 * because the page probes for a devframe host first and must be told there is none before it asks the
 * parent window for a MessagePort. The page gets our theme's colours (see `withDashboardTheme`).
 */
export function powersyncDiagnosticsUi(): PluginOption {
  const distDir = uiDistDir();
  const listFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)]
    );

  return {
    name: 'powersync-diagnostics-ui',
    configureServer(server) {
      server.middlewares.use(DIAGNOSTICS_UI_ROUTE.slice(0, -1), (request, response, next) => {
        const requestPath = normalize(decodeURIComponent((request.url ?? '/').split('?')[0] ?? '')).replace(
          /^(\.\.[/\\])+/,
          ''
        );
        const filePath = join(distDir, requestPath === '/' || requestPath === '' ? 'index.html' : requestPath);
        if (!filePath.startsWith(distDir)) {
          return next();
        }
        if (!existsSync(filePath) || !statSync(filePath).isFile()) {
          response.statusCode = 404;
          response.end();
          return;
        }
        response.setHeader('Content-Type', DIAGNOSTICS_UI_MIME[extname(filePath)] ?? 'application/octet-stream');
        response.setHeader('Cache-Control', 'no-store');
        if (filePath === join(distDir, 'index.html')) {
          response.end(withDashboardTheme(readFileSync(filePath, 'utf8')));
          return;
        }
        createReadStream(filePath).pipe(response);
      });
    },
    generateBundle() {
      for (const filePath of listFiles(distDir)) {
        this.emitFile({
          type: 'asset',
          fileName: `${DIAGNOSTICS_UI_ROUTE.slice(1)}${relative(distDir, filePath).split(sep).join('/')}`,
          source:
            filePath === join(distDir, 'index.html')
              ? withDashboardTheme(readFileSync(filePath, 'utf8'))
              : readFileSync(filePath)
        });
      }
    }
  };
}
