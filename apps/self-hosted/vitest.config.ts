import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  define: {
    __DASHBOARD_VERSION__: JSON.stringify(packageJson.version)
  },
  test: {
    globals: true,
    environment: './tests/jsdom-environment.ts',
    setupFiles: ['./tests/setup.ts']
  }
});
