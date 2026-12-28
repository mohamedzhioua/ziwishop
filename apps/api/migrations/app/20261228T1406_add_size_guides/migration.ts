#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/131470a457a7d673a36cb9c68392089eab735621483125b7208effa64b243fb5/contract';
import endContract from '../../snapshots/131470a457a7d673a36cb9c68392089eab735621483125b7208effa64b243fb5/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/3f1cb5c7f688b33d9b4c1471c0b48a335b882dde321ad1291b88ed4768e2a90a/contract';
import startContract from '../../snapshots/3f1cb5c7f688b33d9b4c1471c0b48a335b882dde321ad1291b88ed4768e2a90a/contract.json' with { type: 'json' };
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
        table: 'measure',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('place', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('size_guide_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'measure_text',
        columns: [
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('measure_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['measure_id', 'language'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'measurement',
        columns: [
          col('measure_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('millimetres', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('size_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['measure_id', 'size_id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'size_guide',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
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
        table: 'size_guide_text',
        columns: [
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('size_guide_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['size_guide_id', 'language'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('size_guide_id', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'measure',
        index: 'measure_size_guide_id_idx_b4a88de8',
        columns: ['size_guide_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'measurement',
        index: 'measurement_size_id_idx_6a72a89a',
        columns: ['size_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'product',
        index: 'product_size_guide_id_idx_b4a88de8',
        columns: ['size_guide_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'measure',
        foreignKey: {
          name: 'measure_size_guide_id_fkey',
          columns: ['size_guide_id'],
          references: { schema: 'public', table: 'size_guide', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'measure_text',
        foreignKey: {
          name: 'measure_text_measure_id_fkey',
          columns: ['measure_id'],
          references: { schema: 'public', table: 'measure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'measurement',
        foreignKey: {
          name: 'measurement_size_id_fkey',
          columns: ['size_id'],
          references: { schema: 'public', table: 'size', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'measurement',
        foreignKey: {
          name: 'measurement_measure_id_fkey',
          columns: ['measure_id'],
          references: { schema: 'public', table: 'measure', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'product',
        foreignKey: {
          name: 'product_size_guide_id_fkey',
          columns: ['size_guide_id'],
          references: { schema: 'public', table: 'size_guide', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'size_guide_text',
        foreignKey: {
          name: 'size_guide_text_size_guide_id_fkey',
          columns: ['size_guide_id'],
          references: { schema: 'public', table: 'size_guide', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
