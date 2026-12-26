#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/f82c78402c3025dc46e022acd399f149ac0f004d423e1db491e9d694082a29b5/contract';
import endContract from '../../snapshots/f82c78402c3025dc46e022acd399f149ac0f004d423e1db491e9d694082a29b5/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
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
        table: 'colour',
        columns: [
          col('address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'colour_text',
        columns: [
          col('colour_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['colour_id', 'language'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'price',
        columns: [
          col('amount', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('currency', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('holds_from', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('price_currency_c6d8a335', sql`currency ~ '^[A-Z]{3}$'`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'product',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'product_text',
        columns: [
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['product_id', 'language'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'size',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('place', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'variant',
        columns: [
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('colour_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('size_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'colour',
        constraint: 'colour_address_key',
        columns: ['address'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'size',
        constraint: 'size_name_key',
        columns: ['name'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'variant',
        constraint: 'variant_code_key',
        columns: ['code'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'variant',
        constraint: 'variant_colour_id_size_id_key',
        columns: ['colour_id', 'size_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'colour',
        index: 'colour_product_id_idx_22a2b7d2',
        columns: ['product_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'price',
        index: 'price_variant_id_holds_from_id_idx_4ac23a92',
        columns: [
          'variant_id',
          { name: 'holds_from', direction: 'desc' },
          { name: 'id', direction: 'desc' },
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'variant',
        index: 'variant_size_id_idx_6a72a89a',
        columns: ['size_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'colour',
        foreignKey: {
          name: 'colour_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'colour_text',
        foreignKey: {
          name: 'colour_text_colour_id_fkey',
          columns: ['colour_id'],
          references: { schema: 'public', table: 'colour', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'price',
        foreignKey: {
          name: 'price_variant_id_fkey',
          columns: ['variant_id'],
          references: { schema: 'public', table: 'variant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product_text',
        foreignKey: {
          name: 'product_text_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'variant',
        foreignKey: {
          name: 'variant_size_id_fkey',
          columns: ['size_id'],
          references: { schema: 'public', table: 'size', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'variant',
        foreignKey: {
          name: 'variant_colour_id_fkey',
          columns: ['colour_id'],
          references: { schema: 'public', table: 'colour', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
