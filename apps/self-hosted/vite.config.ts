import tailwindcss from '@tailwindcss/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin, type ProxyOptions } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';
import tsconfigPaths from 'vite-tsconfig-paths';
import packageJson from './package.json';
import { resolveDashboardVersion } from './src/config/build-version';
import { SERVICE_ROUTES } from './src/service/service-client';

/** The routes the dashboard calls, which the container's nginx allowlists and the dev server forwards. */
const SERVICE_PATHS = Object.values(SERVICE_ROUTES).map(({ path }) => path);

/**
 * In development the dev server stands in for the container's nginx: it forwards the allowlisted
 * routes to the Service with the token, and serves the public runtime config. Neither runs in a
 * production build.
 */
function devServiceProxy(env: Record<string, string>): Plugin {
  const clientUrl = env.POWERSYNC_CLIENT_URL ?? '';
  const skipServiceVersionCheck = env.POWERSYNC_SKIP_SERVICE_VERSION_CHECK === 'true';
  return {
    name: 'powersync-dev-service-proxy',
    apply: 'serve',
    config() {
      const adminUrl = env.POWERSYNC_ADMIN_URL;
      if (!adminUrl) {
        return;
      }
      const target: ProxyOptions = {
        target: adminUrl,
        changeOrigin: true,
        headers: env.POWERSYNC_ADMIN_TOKEN ? { Authorization: `Bearer ${env.POWERSYNC_ADMIN_TOKEN}` } : {}
      };
      return {
        server: { proxy: Object.fromEntries(SERVICE_PATHS.map((path) => [`^${path}$`, target])) }
      };
    },
    configureServer(server) {
      server.middlewares.use('/runtime-config.js', (_request, response) => {
        response.setHeader('Content-Type', 'application/javascript');
        response.end(
          `window.__POWERSYNC_DASHBOARD_CONFIG__ = Object.freeze(${JSON.stringify({ clientUrl, skipServiceVersionCheck })});\n`
        );
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'POWERSYNC_');

  return {
    plugins: [
      tanstackRouter({
        generatedRouteTree: './src/routeTree.gen.ts',
        quoteStyle: 'single',
        target: 'react',
        autoCodeSplitting: true
      }),
      react({ babel: { plugins: ['babel-plugin-react-compiler'] } }),
      tailwindcss(),
      // The sync config parser (@powersync/service-sync-rules) expects Node's Buffer and process.
      nodePolyfills({
        include: ['process', 'buffer'],
        globals: { process: true, Buffer: true },
        protocolImports: true
      }),
      tsconfigPaths(),
      devServiceProxy(env)
    ],
    define: {
      // The image build passes its VERSION here, so a dev build shows its own version.
      __DASHBOARD_VERSION__: JSON.stringify(resolveDashboardVersion(packageJson.version, process.env.DASHBOARD_VERSION))
    },
    resolve: {
      dedupe: ['react', 'react-dom']
    },
    optimizeDeps: {
      // Only the Sync Config editor's YAML worker (a `?worker` import) imports this, so the startup scan misses it,
      // and finding it on the first visit re-bundles the dependencies under a page that is still loading them
      // (a 504 on a chunk). Only @powersync-dashboard/instance depends on monaco-yaml, so the app can't resolve it
      // directly: the `>` resolves it from there.
      include: ['@powersync-dashboard/instance > monaco-yaml/yaml.worker.js']
    },
    build: {
      target: 'es2022',
      // Monaco is bundled rather than fetched from a CDN, so the editor is one large chunk.
      chunkSizeWarningLimit: 5_000
    },
    worker: {
      format: 'es'
    },
    server: {
      port: 5174,
      strictPort: true
    }
  };
});
