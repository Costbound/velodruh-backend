import 'dotenv/config';
import { access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createPostgresControlClient, type ControlClient } from '@prisma/orm-postgres/control';
import { env } from '../config/env.js';
import type { CatalogStore } from '../etl/loader/postgres.loader.js';
import { runEtlPipeline } from '../etl/pipeline.js';
import type { PersistenceSummary } from '../etl/types.js';
import contractJson from './contract.json' with { type: 'json' };
import { db } from './db.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = resolve(CURRENT_DIR, '../..');
export const DEFAULT_MIGRATIONS_DIR = resolve(PROJECT_ROOT, 'migrations');
export const DEFAULT_SNAPSHOTS_DIR = resolve(PROJECT_ROOT, 'data/snapshots');

const TRANSIENT_ERROR_CODES = new Set([
  'DRIVER.CONNECTION_FAILED',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  '57P03', // PostgreSQL: cannot_connect_now (starting up)
  '08001', // PostgreSQL: sqlclient_unable_to_establish_sqlconnection
  '08006', // PostgreSQL: connection_failure
]);

export interface MigrationRunSummary {
  migrationsApplied: number;
  markerHash: string;
  summary: string;
  appliedDirs: string[];
}

export interface RunDatabaseMigrationsOptions {
  connection?: string;
  migrationsDir?: string;
  contract?: unknown;
  maxConnectAttempts?: number;
  retryDelayMs?: number;
  createClient?: (connection: string) => Pick<ControlClient, 'migrate' | 'close'>;
  sleep?: (ms: number) => Promise<void>;
}

export interface SeedCatalogIfEmptyOptions {
  snapshotsDir?: string;
  hasExistingBikes?: () => Promise<boolean>;
  store?: CatalogStore;
}

export interface SeedCatalogResult {
  seeded: boolean;
  bikesLoaded: number;
  persistence: PersistenceSummary | null;
}

export interface BootstrapDatabaseOptions {
  autoMigrate?: boolean;
  autoSeed?: boolean;
  connection?: string;
  migrationsDir?: string;
  snapshotsDir?: string;
  migrationOptions?: Omit<RunDatabaseMigrationsOptions, 'connection' | 'migrationsDir'>;
  seedOptions?: Omit<SeedCatalogIfEmptyOptions, 'snapshotsDir'>;
}

export interface BootstrapDatabaseResult {
  migrated: boolean;
  migrationsApplied: number;
  seeded: boolean;
  bikesLoaded: number;
}

export function isTransientConnectionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const record = error as {
    code?: unknown;
    sqlState?: unknown;
    meta?: { sqlState?: unknown };
    cause?: unknown;
  };

  if (typeof record.code === 'string' && TRANSIENT_ERROR_CODES.has(record.code)) {
    return true;
  }
  if (typeof record.sqlState === 'string' && TRANSIENT_ERROR_CODES.has(record.sqlState)) {
    return true;
  }
  if (
    record.meta &&
    typeof record.meta.sqlState === 'string' &&
    TRANSIENT_ERROR_CODES.has(record.meta.sqlState)
  ) {
    return true;
  }
  if (record.cause && record.cause !== error) {
    return isTransientConnectionError(record.cause);
  }
  return false;
}

function formatMigrationFailure(failure: {
  code: string;
  message: string;
  why?: string;
  fix?: string;
}): string {
  const parts = [`[${failure.code}] ${failure.message}`];
  if (failure.why) parts.push(`Why: ${failure.why}`);
  if (failure.fix) parts.push(`Fix: ${failure.fix}`);
  return parts.join('\n');
}

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Applies all pending Prisma 8 migrations from `migrations/` against PostgreSQL.
 * Safe and idempotent on both an empty database (applies baseline) and an up-to-date database (no-op).
 * Retries transient connection errors briefly so cold-starting RDS/VPC networking recovers cleanly.
 */
export async function runDatabaseMigrations(
  options: RunDatabaseMigrationsOptions = {},
): Promise<MigrationRunSummary> {
  const connection = options.connection ?? env.DATABASE_URL;
  const migrationsDir = options.migrationsDir ?? DEFAULT_MIGRATIONS_DIR;
  const contract = options.contract ?? contractJson;
  const maxConnectAttempts = Math.max(1, options.maxConnectAttempts ?? 5);
  const retryDelayMs = options.retryDelayMs ?? 2_000;
  const createClient =
    options.createClient ?? ((conn: string) => createPostgresControlClient({ connection: conn }));
  const sleep = options.sleep ?? ((ms: number) => delay(ms));

  for (let attempt = 1; attempt <= maxConnectAttempts; attempt += 1) {
    const client = createClient(connection);
    try {
      const result = await client.migrate({
        contract,
        migrationsDir,
        invocation: {
          cwd: PROJECT_ROOT,
          configPath: undefined,
          dbGiven: true,
        },
      });

      if (!result.ok) {
        const failure = result.failure;
        if (isTransientConnectionError(failure) && attempt < maxConnectAttempts) {
          console.warn(
            `[DB] Transient connection error during migration (attempt ${attempt}/${maxConnectAttempts}): ${failure.message}. Retrying in ${retryDelayMs}ms...`,
          );
          await sleep(retryDelayMs);
          continue;
        }
        throw new Error(`Prisma migration failed: ${formatMigrationFailure(failure)}`, {
          cause: failure,
        });
      }

      const value = result.value;
      const appliedDirs = value.applied.map((entry) => entry.dirName);
      if (value.migrationsApplied === 0) {
        console.log(`[DB] Schema is up to date (marker ${value.markerHash.slice(0, 12)}).`);
      } else {
        console.log(
          `[DB] Applied ${value.migrationsApplied} migration(s): ${appliedDirs.join(', ')} (marker ${value.markerHash.slice(0, 12)}).`,
        );
      }

      return {
        migrationsApplied: value.migrationsApplied,
        markerHash: value.markerHash,
        summary: value.summary,
        appliedDirs,
      };
    } catch (error) {
      if (isTransientConnectionError(error) && attempt < maxConnectAttempts) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(
          `[DB] Database unavailable (attempt ${attempt}/${maxConnectAttempts}): ${message}. Retrying in ${retryDelayMs}ms...`,
        );
        await sleep(retryDelayMs);
        continue;
      }
      throw error;
    } finally {
      await client.close();
    }
  }

  throw new Error('Prisma migration exhausted connection retry attempts.');
}

/**
 * Populates the bike catalog from cached offline snapshots (`data/snapshots/`) + curated `CATALOG_BIKES`
 * when the `Bike` table is empty. Spends 0 ReefAPI credits and is a fast no-op once populated.
 */
export async function seedCatalogIfEmpty(
  options: SeedCatalogIfEmptyOptions = {},
): Promise<SeedCatalogResult> {
  const hasExistingBikes =
    options.hasExistingBikes ??
    (async (): Promise<boolean> => {
      const existing = await db.orm.public.Bike.select('id').first();
      return existing !== null;
    });

  if (await hasExistingBikes()) {
    console.log('[DB] Catalog already populated — skipping auto-seed.');
    return { seeded: false, bikesLoaded: 0, persistence: null };
  }

  const snapshotsDir = options.snapshotsDir ?? DEFAULT_SNAPSHOTS_DIR;
  const hasSnapshots = await pathExists(snapshotsDir);

  console.log(
    hasSnapshots
      ? `[DB] Empty catalog detected — seeding from ${snapshotsDir} + curated CATALOG_BIKES (0 credits)...`
      : '[DB] Empty catalog detected — seeding from curated CATALOG_BIKES (0 credits)...',
  );

  const etlResult = await runEtlPipeline({
    snapshotPaths: hasSnapshots ? [snapshotsDir] : [],
    includeSeed: true,
    persist: {
      enabled: true,
      initSchema: false,
      ...(options.store ? { store: options.store } : {}),
    },
  });

  const p = etlResult.persistence;
  if (p) {
    console.log(
      `[DB] Auto-seed complete: +${p.brandsCreated} brands, +${p.shopsCreated} shops, +${p.bikesCreated} bikes, +${p.variantsCreated} variants, +${p.offersCreated} offers.`,
    );
  }

  return {
    seeded: true,
    bikesLoaded: etlResult.bikes.length,
    persistence: etlResult.persistence,
  };
}

/**
 * Container startup bootstrap:
 * 1. Applies pending Prisma 8 migrations (initializes empty DB or migrates forward).
 * 2. Seeds initial catalog data if the `Bike` table is empty (controlled by `DB_AUTO_SEED`).
 */
export async function bootstrapDatabase(
  options: BootstrapDatabaseOptions = {},
): Promise<BootstrapDatabaseResult> {
  const autoMigrate = options.autoMigrate ?? env.DB_AUTO_MIGRATE;
  const autoSeed = options.autoSeed ?? env.DB_AUTO_SEED;

  let migrated = false;
  let migrationsApplied = 0;

  if (autoMigrate) {
    const migrationResult = await runDatabaseMigrations({
      ...options.migrationOptions,
      ...(options.connection !== undefined ? { connection: options.connection } : {}),
      ...(options.migrationsDir !== undefined ? { migrationsDir: options.migrationsDir } : {}),
    });
    migrated = true;
    migrationsApplied = migrationResult.migrationsApplied;
  } else {
    console.log('[DB] DB_AUTO_MIGRATE=false — skipping migrations.');
  }

  let seeded = false;
  let bikesLoaded = 0;

  if (autoSeed) {
    const seedResult = await seedCatalogIfEmpty({
      ...options.seedOptions,
      ...(options.snapshotsDir !== undefined ? { snapshotsDir: options.snapshotsDir } : {}),
    });
    seeded = seedResult.seeded;
    bikesLoaded = seedResult.bikesLoaded;
  } else {
    console.log('[DB] DB_AUTO_SEED=false — skipping auto-seed.');
  }

  return {
    migrated,
    migrationsApplied,
    seeded,
    bikesLoaded,
  };
}

const isMainModule =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  bootstrapDatabase()
    .catch((err: unknown) => {
      console.error('[DB] Bootstrap failed:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await db.close();
    });
}
