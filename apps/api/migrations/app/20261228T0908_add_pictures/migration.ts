#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/8f664e5668add009e167e3aec4c63d62ed545314e88bb1957a74a4df6b048f35/contract';
import endContract from '../../snapshots/8f664e5668add009e167e3aec4c63d62ed545314e88bb1957a74a4df6b048f35/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e2fe7133ada9232ece846c48a4c439a684110d7ea8b5a0f7d476941e50351831/contract';
import startContract from '../../snapshots/e2fe7133ada9232ece846c48a4c439a684110d7ea8b5a0f7d476941e50351831/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'picture',
        columns: [
          col('colour_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('height', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('place', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('width', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'picture_text',
        columns: [
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('picture_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['picture_id', 'language'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'picture',
        index: 'picture_colour_id_idx_8d76166f',
        columns: ['colour_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'picture',
        foreignKey: {
          name: 'picture_colour_id_fkey',
          columns: ['colour_id'],
          references: { schema: 'public', table: 'colour', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'picture_text',
        foreignKey: {
          name: 'picture_text_picture_id_fkey',
          columns: ['picture_id'],
          references: { schema: 'public', table: 'picture', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
