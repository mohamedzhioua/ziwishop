#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/48ee880c28b292e5b6e583733f68b1d16051f0721db38412e97b8eb81dcceadc/contract';
import startContract from '../../snapshots/48ee880c28b292e5b6e583733f68b1d16051f0721db38412e97b8eb81dcceadc/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c945f091b9e0a7393f792f9811dfa48035d0404d2e2f02ff66d70ba2f0c58c65/contract';
import endContract from '../../snapshots/c945f091b9e0a7393f792f9811dfa48035d0404d2e2f02ff66d70ba2f0c58c65/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'order_address',
        columns: [
          col('address_line1', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('address_line2', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('order_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('postcode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('town', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.dropNotNull({ schema: 'public', table: 'order', column: 'fingerprint' }),
      this.addUnique({
        schema: 'public',
        table: 'order_address',
        constraint: 'order_address_order_id_key',
        columns: ['order_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'order',
        index: 'order_fingerprint_ordered_at_idx_d726bf34',
        columns: ['fingerprint', { name: 'ordered_at', direction: 'desc' }],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_address',
        foreignKey: {
          name: 'order_address_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'order', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
