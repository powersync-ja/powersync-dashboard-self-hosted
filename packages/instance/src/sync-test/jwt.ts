import { jwtDecode } from 'jwt-decode';
import { isRecord } from './connectionParameterKinds';

/** A JWT's header and claims, read without checking its signature. */
export interface DecodedJwt {
  header: Record<string, unknown>;
  claims: Record<string, unknown>;
}

/** The header and claims of `token`, or null when it isn't a JWT with an object in each part. */
export function decodeJwt(token: string): DecodedJwt | null {
  try {
    const header = jwtDecode<unknown>(token, { header: true });
    const claims = jwtDecode<unknown>(token);
    return isRecord(header) && isRecord(claims) ? { header, claims } : null;
  } catch {
    return null;
  }
}

/** The user ID in a token's `sub` claim, as text, or undefined when it has none. */
export function readJwtSubject({ claims }: DecodedJwt): string | undefined {
  const { sub } = claims;
  if (typeof sub === 'number') {
    return String(sub);
  }
  return typeof sub === 'string' && sub.length > 0 ? sub : undefined;
}
