#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3f1cb5c7f688b33d9b4c1471c0b48a335b882dde321ad1291b88ed4768e2a90a/contract';
import endContract from '../../snapshots/3f1cb5c7f688b33d9b4c1471c0b48a335b882dde321ad1291b88ed4768e2a90a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/4076eef94ec0f17382d93beae7a1a3b02193bd1cb6ab43ca92bb95da46b94e4a/contract';
import startContract from '../../snapshots/4076eef94ec0f17382d93beae7a1a3b02193bd1cb6ab43ca92bb95da46b94e4a/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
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
        table: 'fabric',
        columns: [
          col('fibre', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('part', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('percent', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['product_id', 'part', 'fibre']),
          checkExpression('fabric_percent_9fb5988f', sql`percent BETWEEN 1 AND 100`),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'colour',
        column: col('model_height', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'colour',
        column: col('model_size_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('fit', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('origin', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'product_text',
        column: col('care', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'colour',
        index: 'colour_model_size_id_idx_0d1ed8ae',
        columns: ['model_size_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'colour',
        foreignKey: {
          name: 'colour_model_size_id_fkey',
          columns: ['model_size_id'],
          references: { schema: 'public', table: 'size', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'fabric',
        foreignKey: {
          name: 'fabric_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
