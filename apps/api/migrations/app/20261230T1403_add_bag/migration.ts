#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/ac71821bfc5e19250f3c21e616172e9ca01da1852ac275281b3a796913e95475/contract';
import startContract from '../../snapshots/ac71821bfc5e19250f3c21e616172e9ca01da1852ac275281b3a796913e95475/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e397fb2c5ae69b7f3b146a130c399eee0b5dd431113528a7fd732e5aa6fb9f6d/contract';
import endContract from '../../snapshots/e397fb2c5ae69b7f3b146a130c399eee0b5dd431113528a7fd732e5aa6fb9f6d/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'bag',
        columns: [
          col('changed_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('fingerprint', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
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
        table: 'bag_line',
        columns: [
          col('added_at', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('bag_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('pieces', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['bag_id', 'variant_id']),
          checkExpression('bag_line_pieces_1155615f', sql`pieces > 0`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'bag',
        constraint: 'bag_fingerprint_country_key',
        columns: ['fingerprint', 'country'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'bag_line',
        index: 'bag_line_variant_id_idx_4a7fac73',
        columns: ['variant_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bag_line',
        foreignKey: {
          name: 'bag_line_variant_id_fkey',
          columns: ['variant_id'],
          references: { schema: 'public', table: 'variant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bag_line',
        foreignKey: {
          name: 'bag_line_bag_id_fkey',
          columns: ['bag_id'],
          references: { schema: 'public', table: 'bag', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
