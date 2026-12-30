#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/8d3f33793bcc2564bf2282164155c5273b9f095d58545aed1ea122e03e96af47/contract';
import startContract from '../../snapshots/8d3f33793bcc2564bf2282164155c5273b9f095d58545aed1ea122e03e96af47/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ef14f6fc5988b755237c509b88ae464b6570d12ba1b1f2b0646b4f2426050acd/contract';
import endContract from '../../snapshots/ef14f6fc5988b755237c509b88ae464b6570d12ba1b1f2b0646b4f2426050acd/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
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
        table: 'collection',
        columns: [
          col('address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('place', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'collection_text',
        columns: [
          col('collection_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['collection_id', 'language'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'product_in_collection',
        columns: [
          col('collection_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['product_id', 'collection_id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'collection',
        constraint: 'collection_address_key',
        columns: ['address'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'product_in_collection',
        index: 'product_in_collection_collection_id_idx_2151ded8',
        columns: ['collection_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'collection_text',
        foreignKey: {
          name: 'collection_text_collection_id_fkey',
          columns: ['collection_id'],
          references: { schema: 'public', table: 'collection', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product_in_collection',
        foreignKey: {
          name: 'product_in_collection_collection_id_fkey',
          columns: ['collection_id'],
          references: { schema: 'public', table: 'collection', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product_in_collection',
        foreignKey: {
          name: 'product_in_collection_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
