/**
 * @fileoverview Requests to the PowerSync Service through the dashboard's same-origin proxy
 * @module service/service-client
 *
 * The browser only ever calls the dashboard's own `/api`; nginx adds the Service token and forwards
 * the allowlisted routes. This client knows nothing of the token or the Service's URL.
 */

import { z } from 'zod';
import { type ServiceFailureKind, ServiceRequestError } from './service-errors';

/** The Service routes the dashboard calls, matching the proxy's allowlist. */
export const SERVICE_ROUTES = {
  diagnostics: { method: 'POST', path: '/api/admin/v1/diagnostics' },
  schema: { method: 'POST', path: '/api/admin/v1/schema' },
  validate: { method: 'POST', path: '/api/admin/v1/validate' },
  reprocess: { method: 'POST', path: '/api/admin/v1/reprocess' },
  currentSyncConfig: { method: 'GET', path: '/api/sync-rules/v1/current' },
  deploySyncConfig: { method: 'POST', path: '/api/sync-rules/v1/deploy' }
} as const;

export type ServiceRoute = keyof typeof SERVICE_ROUTES;

export interface ServiceRequestOptions<T> {
  /** Sent as JSON. Every POST route takes a body, even an empty one. */
  body?: unknown;
  signal?: AbortSignal;
  /** The shape of the response's `data`; anything else is an unexpected response */
  schema: z.ZodType<T>;
}

export interface ServiceClient {
  request<T>(route: ServiceRoute, options: ServiceRequestOptions<T>): Promise<T>;
}

export interface ServiceClientOptions {
  /** The dashboard's origin. Defaults to the page's own, so requests stay same-origin. */
  baseUrl?: string;
}

/** The Service wraps every successful response in `data`. */
const successEnvelope = z.object({ data: z.unknown() });

/** The Service's errors, and the proxy's, which are shaped like them. */
const errorEnvelope = z.object({
  error: z.looseObject({
    code: z.string().optional(),
    description: z.string().optional(),
    details: z.unknown().optional()
  })
});

const GATEWAY_STATUSES = new Set([502, 503, 504]);
/** Refusals that, without the Service's error body, came from a gateway in front of it. */
const REFUSED_STATUSES = new Set([401, 403]);

/** The proxy's own failures, from docker/nginx/dashboard.conf.template. */
const PROXY_FAILURES: Record<string, ServiceFailureKind> = {
  DASHBOARD_PROXY_SERVICE_UNREACHABLE: 'service-unreachable',
  DASHBOARD_PROXY_SERVICE_TIMEOUT: 'service-timeout',
  DASHBOARD_PROXY_ROUTE_NOT_ALLOWED: 'request-rejected',
  DASHBOARD_PROXY_CROSS_ORIGIN_REJECTED: 'request-rejected',
  DASHBOARD_PROXY_REQUEST_TOO_LARGE: 'request-rejected'
};

const MESSAGES = {
  dashboardUnreachable: 'The dashboard couldn’t be reached. Check your network connection.',
  gatewayRedirect:
    'The request was redirected before it reached the dashboard, usually because a sign-in in front of it expired. Reload the page.',
  serviceUnreachable: 'The dashboard couldn’t reach the PowerSync Service.',
  serviceTimeout: 'The PowerSync Service didn’t respond in time.',
  tokenRejected: 'The PowerSync Service rejected the dashboard’s token.',
  unexpectedResponse: 'The PowerSync Service returned a response the dashboard couldn’t read.'
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** `Sync config API disabled: Update sync config in the service configuration` */
const describeServiceError = (description: string | undefined, details: unknown) => {
  const detail = typeof details === 'string' && details.trim() ? details.trim() : undefined;
  if (description && detail && detail !== description) {
    return `${description}: ${detail}`;
  }
  return description ?? detail;
};

const toFailure = (response: Response, body: unknown): ServiceRequestError => {
  const { status } = response;
  const parsedError = errorEnvelope.safeParse(body);
  const serviceError = parsedError.success ? parsedError.data.error : undefined;
  const code = serviceError?.code;

  const proxyFailure = code ? PROXY_FAILURES[code] : undefined;
  if (proxyFailure === 'service-unreachable') {
    return new ServiceRequestError(MESSAGES.serviceUnreachable, { kind: proxyFailure, status, code });
  }
  if (proxyFailure === 'service-timeout') {
    return new ServiceRequestError(MESSAGES.serviceTimeout, { kind: proxyFailure, status, code });
  }
  if (proxyFailure) {
    return new ServiceRequestError(serviceError?.description ?? `The dashboard refused the request (HTTP ${status}).`, {
      kind: proxyFailure,
      status,
      code
    });
  }
  // Only the Service's own 401 says the token was rejected; a gateway's says nothing about it.
  if (status === 401 && serviceError) {
    return new ServiceRequestError(MESSAGES.tokenRejected, { kind: 'token-rejected', status, code });
  }
  // A gateway status without the Service's own error: something answered, but not the Service.
  if (!serviceError && GATEWAY_STATUSES.has(status)) {
    return new ServiceRequestError(`The PowerSync Service is unavailable right now (HTTP ${status}).`, {
      kind: 'gateway-unavailable',
      status
    });
  }
  if (!serviceError && REFUSED_STATUSES.has(status)) {
    return new ServiceRequestError(
      `Something in front of the PowerSync Service refused the request (HTTP ${status}).`,
      {
        kind: 'request-rejected',
        status
      }
    );
  }
  if (!serviceError) {
    return new ServiceRequestError(`${MESSAGES.unexpectedResponse} (HTTP ${status})`, {
      kind: 'unexpected-response',
      status
    });
  }
  const message = describeServiceError(serviceError.description, serviceError.details);
  return new ServiceRequestError(message ?? `The PowerSync Service answered with an error (HTTP ${status}).`, {
    kind: 'service-error',
    status,
    code
  });
};

const isAbort = (error: unknown, signal: AbortSignal | undefined) =>
  signal?.aborted === true || (error instanceof Error && error.name === 'AbortError');

export function createServiceClient({ baseUrl = window.location.origin }: ServiceClientOptions = {}): ServiceClient {
  return {
    async request<T>(route: ServiceRoute, { body, signal, schema }: ServiceRequestOptions<T>): Promise<T> {
      const { method, path } = SERVICE_ROUTES[route];
      let response: Response;
      try {
        // Read `fetch` at call time, so it is whichever the page has now.
        response = await globalThis.fetch(new URL(path, baseUrl), {
          method,
          signal,
          // A gateway redirecting to its sign-in page is reported, not followed.
          redirect: 'manual',
          credentials: 'same-origin',
          headers: { Accept: 'application/json', ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
          body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined
        });
      } catch (error) {
        if (isAbort(error, signal)) {
          throw error;
        }
        throw new ServiceRequestError(MESSAGES.dashboardUnreachable, { kind: 'dashboard-unreachable', cause: error });
      }

      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        throw new ServiceRequestError(MESSAGES.gatewayRedirect, { kind: 'gateway-redirect', status: response.status });
      }

      const responseBody = parseJson(await response.text());
      if (!response.ok) {
        throw toFailure(response, responseBody);
      }

      const envelope = successEnvelope.safeParse(responseBody);
      const data = envelope.success ? schema.safeParse(envelope.data.data) : undefined;
      if (!data?.success) {
        throw new ServiceRequestError(MESSAGES.unexpectedResponse, {
          kind: 'unexpected-response',
          status: response.status,
          cause: data?.error
        });
      }
      return data.data;
    }
  };
}
