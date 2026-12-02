import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ControlClient } from '@prisma/orm-postgres/control';
import { loadEnv } from '../src/config/env.js';
import type {
  BikeWriteInput,
  BrandWriteInput,
  CatalogStore,
  OfferWriteInput,
  ShopWriteInput,
  StoredBikeRow,
  StoredBrandRow,
  StoredOfferRow,
  StoredShopRow,
  StoredVariantRow,
  VariantWriteInput,
} from '../src/etl/loader/postgres.loader.js';
import contractJson from '../src/prisma/contract.json' with { type: 'json' };
import {
  bootstrapDatabase,
  DEFAULT_MIGRATIONS_DIR,
  isTransientConnectionError,
  runDatabaseMigrations,
  seedCatalogIfEmpty,
} from '../src/prisma/migrate.js';

type MockControlClient = Pick<ControlClient, 'migrate' | 'close'>;

function createInMemoryCatalogStore(): {
  store: CatalogStore;
  counts: () => { brands: number; shops: number; bikes: number; variants: number; offers: number };
} {
  let nextId = 1;
  const brands: StoredBrandRow[] = [];
  const shops: StoredShopRow[] = [];
  const bikes: Array<StoredBikeRow & { modelYear: number }> = [];
  const variants: StoredVariantRow[] = [];
  const offers: StoredOfferRow[] = [];

  const store: CatalogStore = {
    async findBrandBySlug(slug) {
      return brands.find((b) => b.slug === slug) ?? null;
    },
    async findBrandByName(name) {
      return brands.find((b) => b.name === name) ?? null;
    },
    async createBrand(data: BrandWriteInput) {
      const row: StoredBrandRow = { id: nextId++, ...data };
      brands.push(row);
      return row;
    },
    async updateBrand(id, data) {
      const target = brands.find((b) => b.id === id);
      if (target) Object.assign(target, data);
    },
    async findShopBySlug(slug) {
      return shops.find((s) => s.slug === slug) ?? null;
    },
    async findShopByName(name) {
      return shops.find((s) => s.name === name) ?? null;
    },
    async createShop(data: ShopWriteInput) {
      const row: StoredShopRow = { id: nextId++, ...data };
      shops.push(row);
      return row;
    },
    async updateShop(id, data) {
      const target = shops.find((s) => s.id === id);
      if (target) Object.assign(target, data);
    },
    async findBikeBySlug(slug) {
      return bikes.find((b) => b.slug === slug) ?? null;
    },
    async findBikeByNameAndYear(brandId, name, modelYear) {
      const target = name.trim().toLowerCase();
      return (
        bikes.find(
          (b) =>
            b.brandId === brandId &&
            b.modelYear === modelYear &&
            b.name.trim().toLowerCase() === target,
        ) ?? null
      );
    },
    async createBike(data: BikeWriteInput) {
      const row = {
        id: nextId++,
        slug: data.slug,
        name: data.name,
        brandId: data.brandId,
        modelYear: data.modelYear,
        description: data.description,
        drivetrain: data.drivetrain,
        weightKg: data.weightKg,
        imageUrl: data.imageUrl,
        keyHighlights: [...data.keyHighlights],
      };
      bikes.push(row);
      return row;
    },
    async updateBike(id, data) {
      const target = bikes.find((b) => b.id === id);
      if (target) Object.assign(target, data);
    },
    async findVariant(bikeId, sizeLabel) {
      return variants.find((v) => v.bikeId === bikeId && v.sizeLabel === sizeLabel) ?? null;
    },
    async createVariant(data: VariantWriteInput) {
      const row: StoredVariantRow = { id: nextId++, ...data };
      variants.push(row);
      return row;
    },
    async updateVariant(id, data) {
      const target = variants.find((v) => v.id === id);
      if (target) Object.assign(target, data);
    },
    async findOffer(bikeVariantId, shopId, productUrl) {
      return (
        offers.find(
          (o) =>
            o.bikeVariantId === bikeVariantId && o.shopId === shopId && o.productUrl === productUrl,
        ) ?? null
      );
    },
    async createOffer(data: OfferWriteInput) {
      const row: StoredOfferRow = { id: nextId++, ...data };
      offers.push(row);
      return row;
    },
    async updateOffer(id, data) {
      const target = offers.find((o) => o.id === id);
      if (target) Object.assign(target, data);
    },
    async runInTransaction<T>(fn: (tx: CatalogStore) => Promise<T>): Promise<T> {
      return await fn(store);
    },
  };

  return {
    store,
    counts: () => ({
      brands: brands.length,
      shops: shops.length,
      bikes: bikes.length,
      variants: variants.length,
      offers: offers.length,
    }),
  };
}

describe('Prisma 8 migrations & auto-seed bootstrap', () => {
  it('parses DB_AUTO_MIGRATE and DB_AUTO_SEED flags cleanly', () => {
    const defaults = loadEnv({});
    expect(defaults.DB_AUTO_MIGRATE).toBe(true);
    expect(defaults.DB_AUTO_SEED).toBe(true);

    const disabled = loadEnv({ DB_AUTO_MIGRATE: 'false', DB_AUTO_SEED: 'false' });
    expect(disabled.DB_AUTO_MIGRATE).toBe(false);
    expect(disabled.DB_AUTO_SEED).toBe(false);
  });

  it('commits a valid baseline migration matching contract.json storageHash', async () => {
    const dbRefRaw = await readFile(join(DEFAULT_MIGRATIONS_DIR, 'app/refs/db.json'), 'utf8');
    const dbRef = JSON.parse(dbRefRaw) as { hash: string };
    expect(dbRef.hash).toBe(contractJson.storage.storageHash);
  });

  it('detects transient connection errors accurately', () => {
    expect(isTransientConnectionError({ code: 'DRIVER.CONNECTION_FAILED' })).toBe(true);
    expect(isTransientConnectionError({ code: 'ECONNREFUSED' })).toBe(true);
    expect(isTransientConnectionError({ meta: { sqlState: '57P03' } })).toBe(true);
    expect(isTransientConnectionError({ cause: { code: 'ETIMEDOUT' } })).toBe(true);
    expect(isTransientConnectionError({ code: 'MIGRATION.HASH_MISMATCH' })).toBe(false);
    expect(isTransientConnectionError(new Error('syntax error'))).toBe(false);
  });

  it('applies pending migrations and always closes the control client', async () => {
    let closed = 0;
    const createClient = (): MockControlClient => ({
      migrate: async () =>
        ({
          ok: true,
          value: {
            migrationsApplied: 1,
            markerHash: contractJson.storage.storageHash,
            summary: 'Applied 1 migration',
            applied: [{ dirName: '20261202T1724_init' }],
            perSpace: [],
          },
        }) as unknown as Awaited<ReturnType<ControlClient['migrate']>>,
      close: async () => {
        closed += 1;
      },
    });

    const res = await runDatabaseMigrations({
      connection: 'postgresql://test:test@localhost:5432/velodruh',
      createClient,
    });

    expect(res.migrationsApplied).toBe(1);
    expect(res.appliedDirs).toEqual(['20261202T1724_init']);
    expect(closed).toBe(1);
  });

  it('retries transient connection errors and succeeds when DB becomes ready', async () => {
    let attempts = 0;
    let closed = 0;
    const sleepCalls: number[] = [];

    const createClient = (): MockControlClient => ({
      migrate: async () => {
        attempts += 1;
        if (attempts < 3) {
          const err = new Error('Database starting up') as Error & { code: string };
          err.code = 'DRIVER.CONNECTION_FAILED';
          throw err;
        }
        return {
          ok: true,
          value: {
            migrationsApplied: 0,
            markerHash: contractJson.storage.storageHash,
            summary: 'Already up to date',
            applied: [],
            perSpace: [],
          },
        } as unknown as Awaited<ReturnType<ControlClient['migrate']>>;
      },
      close: async () => {
        closed += 1;
      },
    });

    const res = await runDatabaseMigrations({
      connection: 'postgresql://test:test@localhost:5432/velodruh',
      maxConnectAttempts: 4,
      retryDelayMs: 50,
      createClient,
      sleep: async (ms) => {
        sleepCalls.push(ms);
      },
    });

    expect(attempts).toBe(3);
    expect(closed).toBe(3);
    expect(sleepCalls).toEqual([50, 50]);
    expect(res.migrationsApplied).toBe(0);
  });

  it('fails fast without retrying on non-transient Prisma migration errors', async () => {
    let attempts = 0;
    let closed = 0;

    const createClient = (): MockControlClient => ({
      migrate: async () => {
        attempts += 1;
        return {
          ok: false,
          failure: {
            code: 'MIGRATION.HASH_MISMATCH',
            message: 'Migration package is corrupt',
            why: 'ops.json was modified manually',
            fix: 'Run node migration.ts to self-emit',
          },
        } as unknown as Awaited<ReturnType<ControlClient['migrate']>>;
      },
      close: async () => {
        closed += 1;
      },
    });

    await expect(
      runDatabaseMigrations({
        connection: 'postgresql://test:test@localhost:5432/velodruh',
        maxConnectAttempts: 5,
        retryDelayMs: 10,
        createClient,
        sleep: async () => {},
      }),
    ).rejects.toThrow('MIGRATION.HASH_MISMATCH');

    expect(attempts).toBe(1);
    expect(closed).toBe(1);
  });

  it('skips auto-seed when catalog already has bikes', async () => {
    const { store, counts } = createInMemoryCatalogStore();
    const res = await seedCatalogIfEmpty({
      hasExistingBikes: async () => true,
      store,
    });

    expect(res.seeded).toBe(false);
    expect(res.bikesLoaded).toBe(0);
    expect(counts().bikes).toBe(0);
  });

  it('seeds curated CATALOG_BIKES when DB is empty and snapshots dir is absent', async () => {
    const { store, counts } = createInMemoryCatalogStore();
    const res = await seedCatalogIfEmpty({
      hasExistingBikes: async () => false,
      snapshotsDir: '/non-existent-snapshots-dir',
      store,
    });

    expect(res.seeded).toBe(true);
    expect(res.bikesLoaded).toBeGreaterThanOrEqual(8);
    expect(counts().bikes).toBeGreaterThanOrEqual(8);
    expect(counts().offers).toBeGreaterThan(0);
  });

  it('seeds full cached snapshots + CATALOG_BIKES when data/snapshots is present', async () => {
    const { store, counts } = createInMemoryCatalogStore();
    const res = await seedCatalogIfEmpty({
      hasExistingBikes: async () => false,
      store,
    });

    expect(res.seeded).toBe(true);
    expect(res.bikesLoaded).toBeGreaterThan(100);
    expect(counts().bikes).toBe(res.bikesLoaded);
    expect(counts().offers).toBeGreaterThan(100);
  });

  it('bootstrapDatabase orchestrates migrate + seed and respects disable flags', async () => {
    const { store } = createInMemoryCatalogStore();
    const res = await bootstrapDatabase({
      autoMigrate: true,
      autoSeed: true,
      connection: 'postgresql://test:test@localhost:5432/velodruh',
      snapshotsDir: '/non-existent-snapshots-dir',
      migrationOptions: {
        createClient: () => ({
          migrate: async () =>
            ({
              ok: true,
              value: {
                migrationsApplied: 1,
                markerHash: contractJson.storage.storageHash,
                summary: 'Applied 1 migration',
                applied: [{ dirName: '20261202T1724_init' }],
                perSpace: [],
              },
            }) as unknown as Awaited<ReturnType<ControlClient['migrate']>>,
          close: async () => {},
        }),
      },
      seedOptions: {
        hasExistingBikes: async () => false,
        store,
      },
    });

    expect(res.migrated).toBe(true);
    expect(res.migrationsApplied).toBe(1);
    expect(res.seeded).toBe(true);
    expect(res.bikesLoaded).toBeGreaterThanOrEqual(8);

    const skipped = await bootstrapDatabase({
      autoMigrate: false,
      autoSeed: false,
    });
    expect(skipped).toEqual({
      migrated: false,
      migrationsApplied: 0,
      seeded: false,
      bikesLoaded: 0,
    });
  });
});
