import { Button, InlineCode, cn, dayjs } from '@powersync-dashboard/ui';
import { TriangleAlert } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import { useSyncConfigFormat } from '../sync-config/data/sync-config-query';
import { syncConfigTerm } from '../sync-config/terminology';
import { hasAuthParameter, PARAMETERS_CLAIM_PREFIX, type AuthParameterReads } from './authParameters';
import type { DecodedJwt } from './jwt';

/** Whether and as whom the token connects, listed before the rest. */
const LEADING_CLAIMS = ['sub', 'exp', 'nbf'];

/** Enough for a typical token, such as Supabase's, before a token with hundreds of claims is cut short. */
const MAX_COLLAPSED_CLAIMS = 16;

/** A value longer than this, as JSON, is cut to a few lines until the list is shown in full. */
const MAX_COLLAPSED_VALUE_LENGTH = 200;

/** How many missing claims are named before the rest are counted. */
const MAX_NAMED_CLAIMS = 5;

interface TokenClaimsListProps {
  token: DecodedJwt;
  /** The claims the deployed Sync Config reads, marked in the list and named when the token lacks them. */
  reads?: AuthParameterReads | null;
}

/** What a claim means here, and whether it stops the token from working now. */
interface ClaimNote {
  text: string;
  /** Exact time, on hover, for a claim that is a time. */
  title?: string;
  isProblem?: boolean;
}

/** What stops a token working as expected: a time it isn't valid at, and claims the Sync Config reads that it lacks. */
export interface TokenProblems {
  /** Such as "Expired an hour ago", or null while the token is valid. */
  validity: string | null;
  missing: string[];
}

/** The claims the Sync Config reads that the token lacks, a `parameters.key` read looked up inside `parameters`. */
function readMissingClaims({ claims }: DecodedJwt, reads: AuthParameterReads | null | undefined): string[] {
  return (reads?.names ?? []).filter((name) => !hasAuthParameter(claims, name));
}

/** Whether `token` has expired or isn't valid yet, and which claims the Sync Config reads it lacks. */
export function readTokenProblems(token: DecodedJwt, reads: AuthParameterReads | null | undefined): TokenProblems {
  const validity = ['exp', 'nbf'].map((name) => readTime(name, token.claims[name])).find((note) => note?.isProblem);
  return { validity: validity?.text ?? null, missing: readMissingClaims(token, reads) };
}

interface TokenProblemsLineProps {
  id: string;
  problems: TokenProblems;
}

/** A token's problems in one line under its input, so they show without opening its claims. Nothing when it has none. */
export function TokenProblemsLine({ id, problems: { validity, missing } }: TokenProblemsLineProps) {
  const term = syncConfigTerm(useSyncConfigFormat());
  if (!validity && missing.length === 0) {
    return null;
  }
  return (
    <p id={id} className="flex gap-1.5 text-sm text-muted-foreground">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
      <span>
        {validity && `${validity}. `}
        {missing.length > 0 && (
          <>
            Missing <ClaimList names={missing} />, which your {term} read.
          </>
        )}
      </span>
    </p>
  );
}

/**
 * A JWT's claims as the client would send them, decoded here without checking the signature, each with
 * what it means to PowerSync: the user ID, when the token expires, and which claims the Sync Config
 * reads. Those come first. Claims the Sync Config reads that the token lacks are named under the list,
 * and the header's algorithm and key close it. A token with many claims, or very long ones, shows the
 * first few in short until asked for all of them.
 */
export function TokenClaimsList({ token, reads }: TokenClaimsListProps) {
  const term = syncConfigTerm(useSyncConfigFormat());
  const [isExpanded, setIsExpanded] = useState(false);
  const { claims, header } = token;
  const readNames = new Set(reads?.names);
  // A `parameters.key` read marks the `parameters` claim it sits in.
  const readsParameters = [...readNames].some((name) => name.startsWith(PARAMETERS_CLAIM_PREFIX));
  const isRead = (name: string) => readNames.has(name) || (name === 'parameters' && readsParameters);
  const missing = readMissingClaims(token, reads);
  const signature = describeSignature(header);

  const rank = (name: string) => {
    const leading = LEADING_CLAIMS.indexOf(name);
    if (leading >= 0) {
      return leading;
    }
    return isRead(name) ? LEADING_CLAIMS.length : LEADING_CLAIMS.length + 1;
  };
  // Sorting keeps the token's own order within each rank.
  const entries = Object.entries(claims)
    .map(([name, value]) => ({ name, value, json: JSON.stringify(value) }))
    .sort((a, b) => rank(a.name) - rank(b.name));
  const hasHiddenClaims = entries.length > MAX_COLLAPSED_CLAIMS;
  const hasLongValues = entries.some(({ json }) => json.length > MAX_COLLAPSED_VALUE_LENGTH);
  const shown = isExpanded ? entries : entries.slice(0, MAX_COLLAPSED_CLAIMS);

  const noteFor = (name: string, value: unknown): ClaimNote | null => {
    if (name === 'sub') {
      return { text: 'User ID' };
    }
    const time = readTime(name, value);
    if (time) {
      return time;
    }
    return isRead(name) ? { text: `Read by your ${term}` } : null;
  };

  return (
    <div className="grid gap-2 rounded-md border bg-muted/30 px-3 py-2 text-xs">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-1">
        {shown.map(({ name, value, json }) => {
          const note = noteFor(name, value);
          return (
            // Each claim is a row of the list's grid.
            <div key={name} className="contents">
              <dt className="font-mono text-muted-foreground">{name}</dt>
              <dd className={cn('font-mono break-all', !isExpanded && 'line-clamp-3')}>{json}</dd>
              <dd
                title={note?.title}
                className={cn(
                  'text-right whitespace-nowrap text-muted-foreground',
                  note?.isProblem && 'text-destructive'
                )}>
                {note?.text}
              </dd>
            </div>
          );
        })}
      </dl>
      {(hasHiddenClaims || hasLongValues) && (
        <div>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-xs text-muted-foreground underline hover:text-foreground"
            onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? 'Show less' : hasHiddenClaims ? `Show all ${entries.length} claims` : 'Show full values'}
          </Button>
        </div>
      )}
      {missing.length > 0 && (
        <p className="flex gap-1.5">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-warning" />
          <span>
            Your {term} also read <ClaimList names={missing} />, which this token doesn&apos;t have.
          </span>
        </p>
      )}
      {signature && <p className="text-muted-foreground">{signature}</p>}
    </div>
  );
}

/** Registered claims that hold a time, in seconds since 1970, and how each reads relative to now. */
function readTime(name: string, value: unknown): ClaimNote | null {
  if (typeof value !== 'number' || !['exp', 'iat', 'nbf'].includes(name)) {
    return null;
  }
  const time = dayjs.unix(value);
  const title = time.toDate().toLocaleString();
  const isPast = time.isBefore(dayjs());
  if (name === 'exp') {
    return isPast
      ? { text: `Expired ${time.fromNow()}`, title, isProblem: true }
      : { text: `Expires ${time.fromNow()}`, title };
  }
  if (name === 'iat') {
    return { text: `Issued ${time.fromNow()}`, title };
  }
  // A token that is already valid needs no note; one that isn't yet is refused until then.
  return isPast ? null : { text: `Valid ${time.fromNow()}`, title, isProblem: true };
}

/** The header's algorithm and key, as PowerSync matches the key to verify the signature. */
function describeSignature(header: Record<string, unknown>): ReactNode {
  const { alg, kid } = header;
  if (typeof alg !== 'string') {
    return null;
  }
  return (
    <>
      Signed with {alg}
      {typeof kid === 'string' && (
        <>
          {' '}
          using key <InlineCode>{kid}</InlineCode>
        </>
      )}
      .
    </>
  );
}

interface ClaimListProps {
  names: string[];
}

/** Claim names as running text: "`a`", "`a` and `b`", "`a`, `b` and `c`", or the first few "and 12 others". */
function ClaimList({ names }: ClaimListProps) {
  const named = names.slice(0, MAX_NAMED_CLAIMS);
  const othersCount = names.length - named.length;
  const parts = [
    ...named.map((name) => <InlineCode key={name}>{name}</InlineCode>),
    ...(othersCount > 0 ? [<Fragment key="others">{othersCount} others</Fragment>] : [])
  ];
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 && (index === parts.length - 1 ? ' and ' : ', ')}
          {part}
        </Fragment>
      ))}
    </>
  );
}
