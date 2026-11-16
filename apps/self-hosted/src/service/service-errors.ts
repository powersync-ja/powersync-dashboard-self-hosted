/**
 * @fileoverview Why a request to the PowerSync Service failed, as far as the dashboard can tell
 * @module service/service-errors
 *
 * The browser only sees what the proxy and the Service answer. Each kind below is one the answer
 * supports; a generic gateway failure is never guessed into a more specific cause.
 */

export type ServiceFailureKind =
  /** The browser couldn't reach the dashboard at all: offline, or the gateway in front is down. */
  | 'dashboard-unreachable'
  /** Something in front of the dashboard redirected the request, usually to sign in again. */
  | 'gateway-redirect'
  /** The proxy couldn't reach the Service: connectivity, DNS or certificate trust. Its log says which. */
  | 'service-unreachable'
  /** The proxy reached the Service, but it didn't answer in time. */
  | 'service-timeout'
  /** A gateway status (502, 503, 504) the dashboard's proxy didn't write; the cause is unknown. */
  | 'gateway-unavailable'
  /** The Service rejected the dashboard's token. */
  | 'token-rejected'
  /** The proxy refused the request: a route it doesn't allow, or a mutation from another origin. */
  | 'request-rejected'
  /** The Service answered with an error of its own. */
  | 'service-error'
  /** A success the dashboard can't read, such as an HTML page from a gateway. */
  | 'unexpected-response';

/** The kinds that mean nobody answered for the Service, which is expected to pass. */
const UNREACHABLE_KINDS = new Set<ServiceFailureKind>([
  'dashboard-unreachable',
  'service-unreachable',
  'service-timeout',
  'gateway-unavailable'
]);

export interface ServiceRequestErrorOptions extends ErrorOptions {
  kind: ServiceFailureKind;
  /** The HTTP status, when there was a response */
  status?: number;
  /** The Service's or the proxy's error code, e.g. `PSYNC_S4104` */
  code?: string;
}

/** A failed Service request. The message is safe to show: it never holds a token or a response body. */
export class ServiceRequestError extends Error {
  readonly kind: ServiceFailureKind;
  readonly status?: number;
  readonly code?: string;

  constructor(message: string, { kind, status, code, ...options }: ServiceRequestErrorOptions) {
    super(message, options);
    this.name = 'ServiceRequestError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }

  /** Whether nobody answered for the Service, rather than the Service answering with a failure */
  get isUnreachable() {
    return UNREACHABLE_KINDS.has(this.kind);
  }
}

/** Finds the `ServiceRequestError` behind an error, which adapters may have wrapped. */
export const findServiceRequestError = (error: unknown): ServiceRequestError | undefined => {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if (current instanceof ServiceRequestError) {
      return current;
    }
    current = current.cause;
  }
  return undefined;
};
