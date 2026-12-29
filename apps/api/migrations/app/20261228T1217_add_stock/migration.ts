#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4076eef94ec0f17382d93beae7a1a3b02193bd1cb6ab43ca92bb95da46b94e4a/contract';
import endContract from '../../snapshots/4076eef94ec0f17382d93beae7a1a3b02193bd1cb6ab43ca92bb95da46b94e4a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/6ea1d28c2c2f206eb102ce281320c92975b4044e00cb2a57d5c3c6bb2106b33a/contract';
import startContract from '../../snapshots/6ea1d28c2c2f206eb102ce281320c92975b4044e00cb2a57d5c3c6bb2106b33a/contract.json' with { type: 'json' };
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
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

const { raw } = postgres({ contract: contractFromJson<End>(endContract) });

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'stock',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('low_level', 'int4', {
            notNull: true,
            default: lit(2),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('pieces', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('place_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('stock_low_level_ac5445e6', sql`low_level >= 0`),
          checkExpression('stock_pieces_f81a2dc3', sql`pieces >= 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_history',
        columns: [
          col('change', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('moment', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('pieces_after', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('place_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('reason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('who', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('stock_history_change_5b48aa04', sql`change <> 0`),
          checkExpression(
            'stock_history_reason_check_5d942833',
            sql`"reason" IN ('received', 'damaged', 'counted', 'imported')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'stock_place',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'stock',
        constraint: 'stock_variant_id_place_id_key',
        columns: ['variant_id', 'place_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock',
        index: 'stock_place_id_idx_54455a3e',
        columns: ['place_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'stock_history',
        index: 'stock_history_variant_id_id_idx_e3ba093a',
        columns: ['variant_id', { name: 'id', direction: 'desc' }],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock',
        foreignKey: {
          name: 'stock_place_id_fkey',
          columns: ['place_id'],
          references: { schema: 'public', table: 'stock_place', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock',
        foreignKey: {
          name: 'stock_variant_id_fkey',
          columns: ['variant_id'],
          references: { schema: 'public', table: 'variant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'stock_history',
        foreignKey: {
          name: 'stock_history_variant_id_place_id_fkey',
          columns: ['variant_id', 'place_id'],
          references: { schema: 'public', table: 'stock', columns: ['variant_id', 'place_id'] },
        },
      }),
      // Added by hand, the only step here that is: the place of the start, and there a line with 0 pieces for each variant
      // that exists. It is SQL because the builder has no insert whose rows come from a select (prisma/orm#30488).
      this.dataTransform(this.endContract, 'the-first-place-and-a-line-for-each-variant', {
        check: () =>
          raw.sql`SELECT 1 AS missing WHERE NOT EXISTS (SELECT 1 FROM stock_place)
            UNION ALL
            SELECT 1 FROM variant WHERE NOT EXISTS (SELECT 1 FROM stock WHERE variant_id = variant.id)`.returnsRow({
            missing: 'pg/int4@1',
          }),
        run: () =>
          raw.sql`WITH place AS (INSERT INTO stock_place DEFAULT VALUES RETURNING id)
            INSERT INTO stock (variant_id, place_id) SELECT variant.id, place.id FROM variant, place`.affectedCount(),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
