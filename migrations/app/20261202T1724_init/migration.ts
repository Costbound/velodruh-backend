#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/d15ec09f3b2c35beafd37bc4ca6b7e867fc1abdb8d50308ad4009bd29404bb07/contract';
import endContract from '../../snapshots/d15ec09f3b2c35beafd37bc4ca6b7e867fc1abdb8d50308ad4009bd29404bb07/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Bike',
        columns: [
          col('asphaltScore', 'int4', {
            notNull: true,
            default: lit(50),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('brakeType', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('brandId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('drivetrain', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('frameMaterial', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('gender', 'text', {
            notNull: true,
            default: lit('UNISEX'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('gravelScore', 'int4', {
            notNull: true,
            default: lit(50),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('hasFenderMounts', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('hasRackMounts', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('imageUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('keyHighlights', 'text[]', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1', many: true },
          }),
          col('modelYear', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('offroadScore', 'int4', {
            notNull: true,
            default: lit(50),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('ridingPosition', 'text', {
            notNull: true,
            default: lit('COMFORTABLE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('suspensionFork', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('weightKg', 'float8', { codecRef: { codecId: 'pg/float8@1' } }),
          col('wheelSize', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Bike_brakeType_check_537ea4cc',
            sql`"brakeType" IN ('HYDRAULIC_DISC', 'MECHANICAL_DISC', 'RIM')`,
          ),
          checkExpression(
            'Bike_category_check_723d2a76',
            sql`"category" IN ('GRAVEL', 'ROAD', 'MTB_HARDTAIL', 'CITY_COMMUTER', 'TOURING', 'HYBRID')`,
          ),
          checkExpression(
            'Bike_frameMaterial_check_2e5198b1',
            sql`"frameMaterial" IN ('ALUMINUM', 'CARBON', 'STEEL')`,
          ),
          checkExpression(
            'Bike_gender_check_908ff56f',
            sql`"gender" IN ('UNISEX', 'MALE', 'FEMALE')`,
          ),
          checkExpression(
            'Bike_keyHighlights_elem_not_null_d66b71cd',
            sql`array_position("keyHighlights", NULL) IS NULL`,
          ),
          checkExpression(
            'Bike_ridingPosition_check_5063a009',
            sql`"ridingPosition" IN ('SPORT', 'COMFORTABLE', 'UPRIGHT')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'BikeVariant',
        columns: [
          col('bikeId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('maxInseamCm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('maxRiderHeightCm', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('minInseamCm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('minRiderHeightCm', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('numericSizeCm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('reachMm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('sizeLabel', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('stackMm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Brand',
        columns: [
          col('country', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('logoUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Offer',
        columns: [
          col('affiliateUrl', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('bikeVariantId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inStock', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('lastCheckedAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('oldPriceUah', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('priceUah', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('productUrl', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('shopId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'QuizSubmission',
        columns: [
          col('asphaltPct', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('gender', 'text', {
            notNull: true,
            default: lit('UNISEX'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('gravelPct', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('heightCm', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('inseamCm', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('maxBudgetUah', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('minBudgetUah', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('offroadPct', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('primaryGoal', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('recommendedCategory', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('recommendedSizeLabel', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('ridingPosition', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('topBikeSlug', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'QuizSubmission_gender_check_908ff56f',
            sql`"gender" IN ('UNISEX', 'MALE', 'FEMALE')`,
          ),
          checkExpression(
            'QuizSubmission_recommendedCategory_check_058a7286',
            sql`"recommendedCategory" IN ('GRAVEL', 'ROAD', 'MTB_HARDTAIL', 'CITY_COMMUTER', 'TOURING', 'HYBRID')`,
          ),
          checkExpression(
            'QuizSubmission_ridingPosition_check_5063a009',
            sql`"ridingPosition" IN ('SPORT', 'COMFORTABLE', 'UPRIGHT')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Shop',
        columns: [
          col('affiliateParamKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('baseUrl', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('logoUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('slug', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Bike',
        constraint: 'Bike_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Brand',
        constraint: 'Brand_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Brand',
        constraint: 'Brand_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Shop',
        constraint: 'Shop_slug_key',
        columns: ['slug'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Shop',
        constraint: 'Shop_name_key',
        columns: ['name'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Bike',
        index: 'Bike_brandId_idx_02e95397',
        columns: ['brandId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BikeVariant',
        index: 'BikeVariant_bikeId_idx_a4008bfd',
        columns: ['bikeId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Offer',
        index: 'Offer_bikeVariantId_idx_6dc8a3ca',
        columns: ['bikeVariantId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Offer',
        index: 'Offer_shopId_idx_e9207c6b',
        columns: ['shopId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Bike',
        foreignKey: {
          name: 'Bike_brandId_fkey',
          columns: ['brandId'],
          references: { schema: 'public', table: 'Brand', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BikeVariant',
        foreignKey: {
          name: 'BikeVariant_bikeId_fkey',
          columns: ['bikeId'],
          references: { schema: 'public', table: 'Bike', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Offer',
        foreignKey: {
          name: 'Offer_bikeVariantId_fkey',
          columns: ['bikeVariantId'],
          references: { schema: 'public', table: 'BikeVariant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Offer',
        foreignKey: {
          name: 'Offer_shopId_fkey',
          columns: ['shopId'],
          references: { schema: 'public', table: 'Shop', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
