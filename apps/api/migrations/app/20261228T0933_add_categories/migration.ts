#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/8f664e5668add009e167e3aec4c63d62ed545314e88bb1957a74a4df6b048f35/contract';
import startContract from '../../snapshots/8f664e5668add009e167e3aec4c63d62ed545314e88bb1957a74a4df6b048f35/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d0720c2582856c2bfa4ffa31ee9876adfd306fb9b8b6dffbb47b7eca695f3824/contract';
import endContract from '../../snapshots/d0720c2582856c2bfa4ffa31ee9876adfd306fb9b8b6dffbb47b7eca695f3824/contract.json' with { type: 'json' };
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
        table: 'category',
        columns: [
          col('address', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('parent_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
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
        table: 'category_text',
        columns: [
          col('category_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['category_id', 'language'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'product_in_category',
        columns: [
          col('category_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('product_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['product_id', 'category_id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'category',
        constraint: 'category_address_key',
        columns: ['address'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'category',
        index: 'category_parent_id_idx_ab33b399',
        columns: ['parent_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'product_in_category',
        index: 'product_in_category_category_id_idx_da7213d4',
        columns: ['category_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'category',
        foreignKey: {
          name: 'category_parent_id_fkey',
          columns: ['parent_id'],
          references: { schema: 'public', table: 'category', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'category_text',
        foreignKey: {
          name: 'category_text_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'category', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product_in_category',
        foreignKey: {
          name: 'product_in_category_category_id_fkey',
          columns: ['category_id'],
          references: { schema: 'public', table: 'category', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product_in_category',
        foreignKey: {
          name: 'product_in_category_product_id_fkey',
          columns: ['product_id'],
          references: { schema: 'public', table: 'product', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
