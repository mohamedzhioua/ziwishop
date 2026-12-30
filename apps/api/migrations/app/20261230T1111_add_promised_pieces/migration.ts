#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/4eb640dc16e7ab1cb38007646a1bdd5352cf867fa82a6f5d307ddda908231bd6/contract';
import startContract from '../../snapshots/4eb640dc16e7ab1cb38007646a1bdd5352cf867fa82a6f5d307ddda908231bd6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ac71821bfc5e19250f3c21e616172e9ca01da1852ac275281b3a796913e95475/contract';
import endContract from '../../snapshots/ac71821bfc5e19250f3c21e616172e9ca01da1852ac275281b3a796913e95475/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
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
        table: 'promised_pieces',
        columns: [
          col('holder', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('pieces', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('place_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('until', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['holder', 'variant_id', 'place_id']),
          checkExpression('promised_pieces_pieces_1155615f', sql`pieces > 0`),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'stock',
        column: col('promised', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'stock',
        constraint: 'stock_promised_72c20104',
        expression: sql`promised BETWEEN 0 AND pieces`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'promised_pieces',
        index: 'promised_pieces_variant_id_place_id_idx_695e90b5',
        columns: ['variant_id', 'place_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'promised_pieces',
        foreignKey: {
          name: 'promised_pieces_variant_id_place_id_fkey',
          columns: ['variant_id', 'place_id'],
          references: { schema: 'public', table: 'stock', columns: ['variant_id', 'place_id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
