import {
  syncConfigTerm,
  useDeployedSyncConfig,
  useInstanceData,
  useSyncConfigFormat
} from '@powersync-dashboard/instance';
import {
  NoSyncConfig,
  SyncTestPanel,
  useDiagnosticsSession,
  useSyncTestConnect
} from '@powersync-dashboard/instance/sync-test';
import { deleteDiagnosticsDatabase } from '@powersync-dashboard/instance/sync-test/database';
import { ConnectionParametersField } from '@powersync-dashboard/instance/sync-test/parameters';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Card,
  CardContent,
  CardFooter,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  LoadingButton,
  PageLayout
} from '@powersync-dashboard/ui';
import { Link } from '@tanstack/react-router';
import { jwtDecode } from 'jwt-decode';
import { ExternalLink, Plug, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { SYNC_TEST_DOCS_URL, DEVELOPMENT_TOKEN_DOCS_URL } from '~/components/sync-test/SyncTest.constants';

export function SyncTestPage() {
  const { connectionUrls } = useInstanceData();
  return (
    <PageLayout
      title="Sync Test"
      description="Connect with a client token to inspect what a user syncs with PowerSync DevTools."
      docsUrl={SYNC_TEST_DOCS_URL}
      isFittedToViewport>
      {connectionUrls.client ? (
        <ClientTokenSession key={connectionUrls.client} endpoint={connectionUrls.client} />
      ) : (
        <Alert>
          <TriangleAlert />
          <AlertTitle>No Client URL Configured</AlertTitle>
          <AlertDescription>
            Set POWERSYNC_CLIENT_URL on the dashboard container to the PowerSync URL your apps connect to.
          </AlertDescription>
        </Alert>
      )}
    </PageLayout>
  );
}

const DocsLink = () => (
  <a
    className="inline-flex items-center gap-1 underline hover:text-foreground"
    href={DEVELOPMENT_TOKEN_DOCS_URL}
    target="_blank"
    rel="noopener noreferrer">
    Development Tokens
    <ExternalLink className="size-3" />
  </a>
);

const claims = z.object({ sub: z.union([z.string().min(1), z.number()]).transform(String) });

/** The subject labels the client in DevTools. The Service verifies the JWT when the client connects. */
function readSubject(token: string): string | undefined {
  try {
    return claims.safeParse(jwtDecode(token)).data?.sub;
  } catch {
    return undefined;
  }
}

interface ClientTokenSessionProps {
  endpoint: string;
}

function ClientTokenSession({ endpoint }: ClientTokenSessionProps) {
  const { session, sessionKey, connect, disconnect, error } = useDiagnosticsSession();
  const { isEmpty, isPending } = useDeployedSyncConfig();
  const format = useSyncConfigFormat();
  // Without a secure context the page shows no form, so it has no column types to read.
  const isSecureContext = window.isSecureContext;
  const client = useSyncTestConnect({
    // Claims on a pasted token cannot authorize opening a previous user's local data.
    connect: (options) => connect(options, { isFresh: true }),
    isFormShown: isSecureContext && !session && !isEmpty && !isPending
  });
  const [token, setToken] = useState('');
  const [tokenError, setTokenError] = useState('');
  const canConnect =
    token.trim().length > 0 && !client.isConnecting && !isPending && !isEmpty && !client.isWaitingForKinds;

  const handleConnect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canConnect) return;
    const jwt = token.trim();
    const subject = readSubject(jwt);
    if (!subject) {
      setTokenError('Enter a client JWT with a user ID in the sub claim.');
      return;
    }
    await client.connect({ endpoint, getToken: () => jwt, subject });
  };

  if (!isSecureContext) {
    return (
      <Alert>
        <TriangleAlert />
        <AlertTitle>Sync Test Needs HTTPS</AlertTitle>
        <AlertDescription>Open the dashboard over HTTPS or on localhost to use Sync Test.</AlertDescription>
      </Alert>
    );
  }

  if (session) {
    return (
      <SyncTestPanel
        key={sessionKey}
        session={session}
        onDisconnect={() => {
          disconnect();
          setToken('');
          void deleteDiagnosticsDatabase().catch(() => undefined);
        }}
      />
    );
  }

  if (isEmpty) {
    const term = syncConfigTerm(format);
    return (
      <NoSyncConfig syncStreamsOrRules={term}>
        <Link to="/instance/sync-streams">Go to {term}</Link>
      </NoSyncConfig>
    );
  }

  return (
    <form onSubmit={handleConnect}>
      <Card>
        <CardContent>
          <FieldGroup>
            <div className="grid gap-7 lg:grid-cols-2">
              <Field data-invalid={!!tokenError}>
                <FieldLabel htmlFor="sync-test-token">Client Token</FieldLabel>
                <Input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  id="sync-test-token"
                  required
                  aria-invalid={!!tokenError}
                  aria-describedby={tokenError ? 'sync-test-token-error' : 'sync-test-token-help'}
                  disabled={client.isConnecting}
                  value={token}
                  onChange={(event) => {
                    setToken(event.target.value);
                    setTokenError('');
                  }}
                />
                <FieldDescription id="sync-test-token-help">
                  Paste the JWT your app uses to sync with {endpoint}. <br /> See <DocsLink /> for how to generate one.
                </FieldDescription>
                {tokenError && <FieldError id="sync-test-token-error">{tokenError}</FieldError>}
              </Field>
              <ConnectionParametersField
                parameters={client.parameters}
                onChange={client.setParameters}
                parameterKinds={client.parameterKinds}
                suggestedKeys={client.suggestedKeys}
                disabled={client.isConnecting}
                syncStreamsOrRules={syncConfigTerm(format)}
              />
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </FieldGroup>
        </CardContent>
        <CardFooter className="border-t">
          <LoadingButton type="submit" disabled={!canConnect} loading={client.isConnecting} loadingText="Connecting…">
            <Plug /> Connect
          </LoadingButton>
        </CardFooter>
      </Card>
    </form>
  );
}
