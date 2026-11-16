import type { ServiceDiagnostics } from '@powersync-dashboard/instance';
import { buildServiceDiagnostics } from '@powersync-dashboard/instance/testing';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';

/** The dashboard's origin in tests; the client calls its `/api` like the page does. */
export const DASHBOARD_ORIGIN = 'http://dashboard.test';

export const server = setupServer();

const url = (path: string) => `${DASHBOARD_ORIGIN}${path}`;

/** The Service's success envelope. */
export const serviceData = (data: JsonBodyType) => HttpResponse.json({ data });

/** The Service's error envelope, which the proxy's own errors share. */
export const serviceError = (status: number, code: string, description: string, details?: string) =>
  HttpResponse.json({ error: { name: 'ServiceError', status, code, description, details } }, { status });

/** A supported Service: the diagnostics additions with a version at the minimum. */
export const supportedDiagnostics = (
  overrides: Partial<ServiceDiagnostics> & Record<string, unknown> = {},
  { version = '1.28.0', mode = 'api' }: { version?: string | null; mode?: 'api' | 'config' | null } = {}
): ServiceDiagnostics => ({
  ...buildServiceDiagnostics(),
  ...(version === null ? {} : { service: { version } }),
  ...(mode === null ? {} : { sync_config_source: mode }),
  ...overrides
});

type Resolver = Parameters<typeof http.post>[1];

export const onDiagnostics = (resolver: Resolver) => http.post(url('/api/admin/v1/diagnostics'), resolver);
export const onSchema = (resolver: Resolver) => http.post(url('/api/admin/v1/schema'), resolver);
export const onValidate = (resolver: Resolver) => http.post(url('/api/admin/v1/validate'), resolver);
export const onReprocess = (resolver: Resolver) => http.post(url('/api/admin/v1/reprocess'), resolver);
export const onCurrentSyncConfig = (resolver: Resolver) => http.get(url('/api/sync-rules/v1/current'), resolver);
export const onDeploy = (resolver: Resolver) => http.post(url('/api/sync-rules/v1/deploy'), resolver);

/** `/current` before anything is active, as the Service answers it. */
export const noActiveSyncConfig = () => serviceError(422, 'PSYNC_S4104', 'No active sync config');

/** The proxy's answer when it cannot reach the Service. */
export const proxyServiceUnreachable = () =>
  serviceError(502, 'DASHBOARD_PROXY_SERVICE_UNREACHABLE', 'The dashboard could not reach the PowerSync Service.');
