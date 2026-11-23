/**
 * @fileoverview The parts of a source database URI that are safe to show
 * @module diagnostics/database-connection
 *
 * Diagnostics report each connection's URI. It may carry credentials or a query string with
 * secrets, so only the type, hosts, ports and database are read out of it, and the URI itself is
 * never kept.
 */

/** A source database connection as the Health page shows it. */
export interface DatabaseConnectionInfo {
  id: string;
  /** e.g. PostgreSQL; `Unknown` when the URI can't be read */
  type: string;
  /** One per host; several for a MongoDB replica set */
  hosts: string[];
  /** The port of each host, or its type's default, when known */
  ports: string[];
  database?: string;
  isConnected: boolean;
  /**
   * Bytes of the source database's log (Postgres WAL, MySQL binlog) the active sync config hasn't
   * replicated yet. The Service reports none for other source databases, without an active sync
   * config, or when it can't read the source.
   */
  unreplicatedLogBytes?: number;
}

interface DatabaseType {
  label: string;
  /** The port a client uses when the URI names none */
  defaultPort?: number;
}

const DATABASE_TYPES: Record<string, DatabaseType> = {
  postgres: { label: 'PostgreSQL', defaultPort: 5432 },
  postgresql: { label: 'PostgreSQL', defaultPort: 5432 },
  mongodb: { label: 'MongoDB', defaultPort: 27017 },
  // An SRV record resolves its own hosts and ports.
  'mongodb+srv': { label: 'MongoDB' },
  mysql: { label: 'MySQL', defaultPort: 3306 },
  mssql: { label: 'SQL Server', defaultPort: 1433 },
  sqlserver: { label: 'SQL Server', defaultPort: 1433 }
};

/** scheme://[userinfo@]authority[/path][?query][#fragment] */
const URI_PATTERN = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)(\/[^?#]*)?/i;
/** host, [ipv6] or host:port */
const HOST_PATTERN = /^(\[[^\]]+\]|[^:]+)(?::(\d+))?$/;

const decodeDatabase = (path: string | undefined) => {
  const name = path?.replace(/^\//, '');
  if (!name) {
    return undefined;
  }
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

/** Reads what is safe to show from one connection the diagnostics report. */
export const describeDatabaseConnection = (connection: {
  id: string;
  postgres_uri: string;
  connected: boolean;
}): DatabaseConnectionInfo => {
  const unreadable: DatabaseConnectionInfo = {
    id: connection.id,
    type: 'Unknown',
    hosts: [],
    ports: [],
    isConnected: connection.connected
  };
  const match = URI_PATTERN.exec(connection.postgres_uri.trim());
  if (!match) {
    return unreadable;
  }
  const [matched, scheme, authority, path] = match;
  // An `@` after the authority means credentials with an unencoded `/`, `?` or `#`: where they end
  // can't be told, so nothing is read rather than risk showing part of them.
  if (connection.postgres_uri.trim().slice(matched.length).includes('@') || path?.includes('@')) {
    return unreadable;
  }
  // Credentials come before the last `@`; nothing before it is kept.
  const hostList = authority!.slice(authority!.lastIndexOf('@') + 1);
  const hosts = hostList
    .split(',')
    .map((entry) => HOST_PATTERN.exec(entry.trim()))
    .filter((host) => host !== null);
  if (hosts.length === 0) {
    return unreadable;
  }

  const databaseType = DATABASE_TYPES[scheme!.toLowerCase()];
  const defaultPort = databaseType?.defaultPort;
  const ports = hosts
    .map(([, , port]) => port ?? (defaultPort ? `${defaultPort} (default)` : undefined))
    .filter((port) => port !== undefined);

  return {
    id: connection.id,
    type: databaseType?.label ?? scheme!,
    hosts: hosts.map(([, host]) => host!),
    // Repeated defaults say nothing more than one.
    ports: [...new Set(ports)],
    database: decodeDatabase(path),
    isConnected: connection.connected
  };
};
