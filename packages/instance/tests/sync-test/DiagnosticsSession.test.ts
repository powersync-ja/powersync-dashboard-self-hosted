import { describe, expect, it, vi } from 'vitest';
import { DiagnosticsSession } from '../../src/sync-test/DiagnosticsSession';

const mocks = vi.hoisted(() => {
  const initError = new Error('Could not open the database');
  return {
    initError,
    release: vi.fn(),
    action: vi.fn(async () => {}),
    deleteDatabase: vi.fn(async () => {}),
    lock: null as Promise<void> | null,
    createDatabase: vi.fn(() => ({
      registerListener: () => () => {},
      connect: vi.fn(async () => {
        throw initError;
      }),
      disconnect: vi.fn(async () => {}),
      close: vi.fn(async () => {
        throw initError;
      }),
      currentStatus: {}
    }))
  };
});

vi.mock('@powersync/diagnostics/agent', () => ({
  createIntegration: () => ({ close: async () => {}, action: mocks.action })
}));
vi.mock('../../src/sync-test/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/sync-test/database')>()),
  DIAGNOSTICS_DB_FILENAME: 'powersync-sync-diagnostics.db',
  selectDiagnosticsVfs: () => 'vfs',
  createDiagnosticsDatabase: mocks.createDatabase,
  deleteDatabase: mocks.deleteDatabase,
  acquireDatabaseLock: async () => {
    await mocks.lock;
    return mocks.release;
  }
}));
vi.mock('../../src/sync-test/checkpointMode', () => ({ detectCheckpointMode: async () => 'legacy' }));

const createSession = ({ endpoint = 'https://a.test', subject = 'u', isFresh = false } = {}) =>
  new DiagnosticsSession({ credentials: { endpoint, token: 't' }, subject }, { isFresh, onClearData: async () => {} });

describe('DiagnosticsSession', () => {
  it('closes a session whose database failed to open without throwing again, and frees the database', async () => {
    mocks.release.mockClear();
    const session = createSession();

    await expect(session.open()).rejects.toThrow(mocks.initError);

    await expect(session.close()).resolves.toBeUndefined();
    expect(mocks.release).toHaveBeenCalledOnce();
  });

  it('frees the database without opening it when closed while waiting for another session to let go', async () => {
    mocks.release.mockClear();
    mocks.createDatabase.mockClear();
    let freeLock = () => {};
    mocks.lock = new Promise<void>((resolve) => {
      freeLock = resolve;
    });
    const session = createSession();

    const opening = session.open();
    await session.close();
    freeLock();

    await expect(opening).resolves.toBeUndefined();
    expect(mocks.release).toHaveBeenCalledOnce();
    expect(mocks.createDatabase).not.toHaveBeenCalled();
    mocks.lock = null;
  });

  it('starts from an empty database for another user or instance, or when asked to, and keeps it otherwise', async () => {
    localStorage.clear();
    mocks.deleteDatabase.mockClear();
    /** How many times the database has been deleted once a session with `options` has run. */
    const deletesAfter = async (options: Parameters<typeof createSession>[0]) => {
      const session = createSession(options);
      // The mocked database fails to connect, which comes after the delete.
      await session.open().catch(() => undefined);
      await session.close();
      return mocks.deleteDatabase.mock.calls.length;
    };

    expect(await deletesAfter({ subject: 'u' })).toBe(1);
    expect(await deletesAfter({ subject: 'u' }), 'The same user on the same instance keeps their data').toBe(1);
    expect(await deletesAfter({ subject: 'v' }), "Another user must not see the last user's data").toBe(2);
    expect(await deletesAfter({ subject: 'v', endpoint: 'https://b.test' })).toBe(3);
    expect(await deletesAfter({ subject: 'v', endpoint: 'https://b.test', isFresh: true })).toBe(4);
  });

  it('subscribes to the Sync Streams it was given with a TTL above 0, which the PowerSync core can drop while held', async () => {
    mocks.action.mockClear();
    const session = new DiagnosticsSession(
      {
        credentials: { endpoint: 'https://a.test', token: 't' },
        subject: 'u',
        streams: [{ name: 'list_todos', params: { list_id: '1' } }]
      },
      { isFresh: false, onClearData: async () => {} }
    );

    // The mocked database fails to connect, which comes after the subscribe.
    await session.open().catch(() => undefined);
    await session.close();

    expect(mocks.action).toHaveBeenCalledWith({
      action: 'subscribeStream',
      args: { name: 'list_todos', params: { list_id: '1' }, ttl: 1 }
    });
  });
});
