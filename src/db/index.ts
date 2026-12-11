// src/db/index.ts
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';
import {
  getCloudSqlConfig,
  getDatabaseUrl,
  hasDatabaseConfig,
  isLocalDatabaseUrl,
  isLocalHost,
  validateStartupEnv,
} from '../lib/env.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _drizzleDb: NodePgDatabase<typeof schema> | undefined;
}

export class DatabaseUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseUnavailableError';
  }
}

export function isDatabaseConfigured(): boolean {
  return hasDatabaseConfig();
}

export function getPool(): Pool {
  if (global._postgresPool) {
    return global._postgresPool;
  }

  validateStartupEnv();

  const connectionString = getDatabaseUrl();
  if (connectionString) {
    const useSsl = !isLocalDatabaseUrl(connectionString);
    global._postgresPool = new Pool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  } else {
    const cloudSql = getCloudSqlConfig();
    if (!cloudSql) {
      throw new DatabaseUnavailableError(
        'Missing required environment variable DATABASE_URL. Set DATABASE_URL in your Render environment settings.',
      );
    }
    const isSocketOrLocal = cloudSql.host.startsWith('/') || isLocalHost(cloudSql.host);
    global._postgresPool = new Pool({
      host: cloudSql.host,
      user: cloudSql.user,
      password: cloudSql.password,
      database: cloudSql.database,
      ssl: isSocketOrLocal ? false : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }

  global._postgresPool.on('error', (err) => {
    console.warn('[AURA DB] Unexpected error on idle PostgreSQL pool client:', err.message);
  });

  return global._postgresPool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!global._drizzleDb) {
    global._drizzleDb = drizzle(getPool(), { schema });
  }
  return global._drizzleDb;
}

export async function closePool(): Promise<void> {
  if (global._postgresPool) {
    await global._postgresPool.end();
    global._postgresPool = undefined;
    global._drizzleDb = undefined;
  }
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      error: 'DATABASE_URL environment variable is not set.',
    };
  }

  const start = Date.now();
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    return {
      configured: true,
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database connection error';
    console.warn('[AURA Health] Database connectivity check failed:', message);
    return {
      configured: true,
      connected: false,
      latencyMs: Date.now() - start,
      error: 'Database is currently unreachable.',
    };
  }
}

// Lazy singleton proxy so importing `db` never opens a connection during build time
export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
