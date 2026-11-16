/// <reference types="vite/client" />

/** The dashboard's release, from package.json, defined at build time. */
declare const __DASHBOARD_VERSION__: string;

interface Window {
  /** Public runtime configuration, written by the container at start. See config/runtime-config.ts. */
  __POWERSYNC_DASHBOARD_CONFIG__?: unknown;
}
