import { useEffect, useRef, useState } from 'react';
import { DiagnosticsSession, type DiagnosticsSessionOptions } from './DiagnosticsSession';

/**
 * How a connect ended: connected, failed with what the service or the client reported, or dropped as
 * the page was left. A connect the service rejects still opens the session, so the DevTools show why
 * and the client retries.
 */
export type DiagnosticsConnectResult =
  | { status: 'connected' }
  | { status: 'failed'; error: string }
  | { status: 'abandoned' };

/**
 * Owns at most one diagnostics session for the page: connecting replaces the previous one, and leaving
 * the page closes it, so no headless client keeps syncing after the user has moved on. `sessionKey`
 * changes with every session, for keying the frame that shows it.
 */
export function useDiagnosticsSession() {
  const [session, setSession] = useState<DiagnosticsSession | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // The session still opening is not in state yet, so leaving the page or disconnecting has to close it from here.
  const openingRef = useRef<DiagnosticsSession | null>(null);
  // A connect still minting its token can resume after the page is gone, when nothing would close what it opens.
  const isUnmountedRef = useRef(false);
  // Counts opens and disconnects: an open still closing the previous session has no session of its own to close yet.
  const latestAttemptRef = useRef(0);

  useEffect(() => {
    return () => {
      void session?.close();
    };
  }, [session]);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      void openingRef.current?.close();
    };
  }, []);

  /** Opens a session in place of `previous`, which closes first: every session uses the same database file. */
  const open = async (
    options: DiagnosticsSessionOptions,
    previous: DiagnosticsSession | null,
    isFresh: boolean
  ): Promise<DiagnosticsConnectResult> => {
    setError(null);
    const attempt = ++latestAttemptRef.current;
    await previous?.close();
    if (isUnmountedRef.current || attempt !== latestAttemptRef.current) {
      return { status: 'abandoned' };
    }
    const next: DiagnosticsSession = new DiagnosticsSession(options, {
      isFresh,
      onClearData: async () => {
        await open(options, next, true);
      }
    });
    openingRef.current = next;
    // Left behind by leaving the page, disconnecting, or a newer connect.
    const isAbandoned = () => isUnmountedRef.current || openingRef.current !== next;
    try {
      const downloadError = await next.open();
      if (isAbandoned()) {
        await next.close();
        return { status: 'abandoned' };
      }
      setSession(next);
      setSessionKey((key) => key + 1);
      return downloadError ? { status: 'failed', error: downloadError.message } : { status: 'connected' };
    } catch (cause) {
      await next.close();
      if (isAbandoned()) {
        return { status: 'abandoned' };
      }
      setSession(null);
      const message = cause instanceof Error ? cause.message : 'Could not connect the client.';
      setError(message);
      return { status: 'failed', error: message };
    } finally {
      if (openingRef.current === next) {
        openingRef.current = null;
      }
    }
  };

  const connect = (options: DiagnosticsSessionOptions, { isFresh = false } = {}) => open(options, session, isFresh);

  const disconnect = () => {
    // A Clear & re-sync may still be closing the old session or opening its replacement, which would bring the client back.
    latestAttemptRef.current += 1;
    const opening = openingRef.current;
    openingRef.current = null;
    void opening?.close();
    setSession(null);
  };

  return { session, sessionKey, error, connect, disconnect };
}
