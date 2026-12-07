import {
  Field,
  FieldError,
  FieldLabel,
  InfoTooltip,
  InlineCode,
  InputGroup,
  InputGroupAddon,
  InputGroupInput
} from '@powersync-dashboard/ui';
import type { ReactNode } from 'react';
import type { AuthParameterReads } from './authParameters';
import { decodeJwt, readJwtSubject, type DecodedJwt } from './jwt';
import { TokenClaimsDialog } from './TokenClaimsDialog';
import { readTokenProblems, TokenProblemsLine } from './TokenClaimsList';

/** How a backend creates the JWTs clients connect with, linked from the Client Token tooltip. */
const CLIENT_AUTH_DOCS_URL = 'https://docs.powersync.com/configuration/auth/overview';

/** The `Bearer ` or `Token ` a token copied from a request header or a log line starts with, and any quotes around it. */
const TOKEN_WRAPPING = /^["']?(?:(?:bearer|token)\s+)?|["']$/gi;

/** A pasted client token as the client would send it, decoded, with the user it syncs as, or why it can't connect. */
export interface ClientToken {
  /** The JWT alone, without a header's scheme or quotes around it. */
  jwt: string;
  decoded: DecodedJwt | null;
  subject: string | undefined;
  error: string | null;
}

/** Reads a pasted client token. Nothing pasted is no error, so the field doesn't complain before it's used. */
export function readClientToken(text: string): ClientToken {
  const jwt = text.trim().replace(TOKEN_WRAPPING, '');
  const decoded = jwt ? decodeJwt(jwt) : null;
  const subject = decoded ? readJwtSubject(decoded) : undefined;
  const error = !jwt
    ? null
    : !decoded
      ? 'Not a JWT. A JWT has three parts separated by dots.'
      : !subject
        ? 'This token has no user ID in its sub claim.'
        : null;
  return { jwt, decoded, subject, error };
}

interface ClientTokenFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  /** Help under the input, such as where to get a token, which the input is described by. */
  description?: ReactNode;
  /** Anything else under the input, such as a link to sign in another way. */
  footer?: ReactNode;
  /** The claims the deployed Sync Config reads, marked among the token's claims. */
  reads?: AuthParameterReads | null;
  /** Something to do with the decoded claims, beside them in their dialog. */
  claimsAction?: (token: DecodedJwt) => ReactNode;
}

/**
 * A JWT from the user's app to connect with, masked as it is a credential, and decoded as soon as it is
 * pasted: a token that can't connect says why, one that has expired or lacks claims the Sync Config
 * reads says so in a line, and its claims open in a dialog, without a trip to another site.
 */
export function ClientTokenField({
  id,
  value,
  onChange,
  disabled,
  description,
  footer,
  reads,
  claimsAction
}: ClientTokenFieldProps) {
  const { decoded, error } = readClientToken(value);
  const problems = decoded ? readTokenProblems(decoded, reads) : null;
  const hasProblems = !!problems && (!!problems.validity || problems.missing.length > 0);
  const errorId = `${id}-error`;
  const problemsId = `${id}-problems`;
  const descriptionId = `${id}-description`;
  const describedBy = [error && errorId, hasProblems && problemsId, description && descriptionId]
    .filter(Boolean)
    .join(' ');
  return (
    <Field data-invalid={!!error}>
      <div className="flex items-center gap-1.5">
        <FieldLabel htmlFor={id}>Client Token</FieldLabel>
        <InfoTooltip label="About Client Token" docsUrl={CLIENT_AUTH_DOCS_URL}>
          A JWT from your backend. The client syncs as the user in its <InlineCode>sub</InlineCode> claim.
        </InfoTooltip>
      </div>
      <InputGroup>
        <InputGroupInput
          id={id}
          type="password"
          autoComplete="off"
          spellCheck={false}
          aria-required="true"
          aria-invalid={!!error}
          aria-describedby={describedBy || undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="A JWT from your app"
          disabled={disabled}
        />
        {decoded && (
          <InputGroupAddon align="inline-end">
            <TokenClaimsDialog label="Client Token" token={decoded} reads={reads} action={claimsAction?.(decoded)} />
          </InputGroupAddon>
        )}
      </InputGroup>
      {error && <FieldError id={errorId}>{error}</FieldError>}
      {problems && <TokenProblemsLine id={problemsId} problems={problems} />}
      {description && <div id={descriptionId}>{description}</div>}
      {footer}
    </Field>
  );
}
