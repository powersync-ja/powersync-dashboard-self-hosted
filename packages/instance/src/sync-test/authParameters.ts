import { parameterKeySegments } from './connectionParameterKinds';
import { readConfigSql } from './connectionParameters';

/** The token claims a Sync Config reads besides the user ID, which Sync Streams call auth parameters. */
export interface AuthParameterReads {
  /** The claims read by name, each once. `parameters.key` is a key inside the `parameters` claim. */
  names: string[];
  /** The config also reads the token whole, such as `auth.parameters()` passed to a function, so `names` may miss some. */
  hasUnnamedReads: boolean;
}

/**
 * Sync Streams read claims through `auth.parameter('key')` or `auth.parameters() ->> 'key'`, Sync Rules
 * through `request.jwt() ->> 'key'`. `->> '$.org.id'` is a JSON path into the `org` claim.
 */
const CLAIM_PATTERNS = [
  /auth\.parameter\(\s*'([^']+)'\s*\)/g,
  /auth\.parameters\(\)\s*->>?\s*'([^']+)'/g,
  /request\.jwt\(\)\s*->>?\s*'([^']+)'/g
];

/** Sync Rules' `token_parameters.key` reads the token's `parameters` claim, and `token_parameters.user_id` the user ID. */
const TOKEN_PARAMETERS_PATTERN = /\btoken_parameters\.(\w+)/g;

/** How a key inside the `parameters` claim is named, such as `parameters.org`. */
export const PARAMETERS_CLAIM_PREFIX = 'parameters.';

/** The whole token, not one key of it. */
const WHOLE_TOKEN_PATTERN = /(?:auth\.parameters|request\.jwt)\(\)(?!\s*->>?\s*')/;

/** The claims besides `sub` that a parsed Sync Config reads, in the order it first names them. */
export function readAuthParameters(parsedConfig: unknown): AuthParameterReads {
  const sql = readConfigSql(parsedConfig);
  const names = new Set<string>();
  for (const pattern of CLAIM_PATTERNS) {
    for (const match of sql.matchAll(pattern)) {
      const name = match[1] && parameterKeySegments(match[1])[0];
      if (name && name !== 'sub') {
        names.add(name);
      }
    }
  }
  for (const match of sql.matchAll(TOKEN_PARAMETERS_PATTERN)) {
    const key = match[1];
    if (key && key !== 'user_id') {
      names.add(`${PARAMETERS_CLAIM_PREFIX}${key}`);
    }
  }
  return { names: [...names], hasUnnamedReads: WHOLE_TOKEN_PATTERN.test(sql) };
}

/** Whether `claims` hold the claim a Sync Config reads as `name`, looking inside `parameters` for `parameters.key`. */
export function hasAuthParameter(claims: Record<string, unknown>, name: string): boolean {
  if (name.startsWith(PARAMETERS_CLAIM_PREFIX)) {
    const parameters = claims.parameters;
    return (
      typeof parameters === 'object' && parameters !== null && name.slice(PARAMETERS_CLAIM_PREFIX.length) in parameters
    );
  }
  return name in claims;
}
