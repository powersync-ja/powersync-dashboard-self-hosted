/**
 * @fileoverview Public configuration the container supplies at start
 * @module config/runtime-config
 *
 * `docker-start.sh` writes `/runtime-config.js`, which `index.html` loads before the app. It holds
 * public values only; the Service token and internal URL stay in nginx.
 */

import { z } from 'zod';

export interface RuntimeConfig {
  /** The public URL client SDKs connect to; empty when not configured */
  clientUrl: string;
  /**
   * Whether the operator chose to run against a Service below the Minimum Service Version, such as
   * a development build. Unsafe: the dashboard runs untested and says so on every page.
   */
  skipServiceVersionCheck: boolean;
}

/** Each field reads as not configured when missing or malformed. */
const runtimeConfig = z.object({
  clientUrl: z.string().catch(''),
  skipServiceVersionCheck: z.boolean().catch(false)
});

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

/** Reads the runtime configuration, treating anything missing or malformed as not configured. */
export const readRuntimeConfig = (value: unknown): RuntimeConfig => {
  const parsed = runtimeConfig.safeParse(value);
  if (!parsed.success) {
    return { clientUrl: '', skipServiceVersionCheck: false };
  }
  const clientUrl = parsed.data.clientUrl.trim();
  return {
    clientUrl: isHttpUrl(clientUrl) ? clientUrl : '',
    skipServiceVersionCheck: parsed.data.skipServiceVersionCheck
  };
};

/** The host clients connect to, which names the instance; empty when the client URL isn't configured. */
export const clientHost = (clientUrl: string): string => {
  try {
    return new URL(clientUrl).host;
  } catch {
    return '';
  }
};

const DASHBOARD_NAME = 'PowerSync Dashboard';

/** The browser tab's title: the instance's name leads when the client URL is configured. */
export const documentTitle = ({ clientUrl }: Pick<RuntimeConfig, 'clientUrl'>): string => {
  const host = clientHost(clientUrl);
  return host ? `${host} | ${DASHBOARD_NAME}` : DASHBOARD_NAME;
};
