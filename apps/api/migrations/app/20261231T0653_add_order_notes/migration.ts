#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/33b0646cb2fcf52562eb843a66f225b846eb193fb6610204c78f49667c451f5d/contract';
import endContract from '../../snapshots/33b0646cb2fcf52562eb843a66f225b846eb193fb6610204c78f49667c451f5d/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/55fefb151b8b7e5c2d9ac70f61e2837d49c017f08f0ad68d669d295cb28382b4/contract';
import startContract from '../../snapshots/55fefb151b8b7e5c2d9ac70f61e2837d49c017f08f0ad68d669d295cb28382b4/contract.json' with { type: 'json' };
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
        table: 'order_note',
        columns: [
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('key', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('order_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('text', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('who', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('written_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'order_note_email',
        columns: [
          col('given_up_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('html', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('note_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('sent_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('subject', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('text', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'order_note_email_became_fd35510f',
            sql`sent_at IS NULL OR given_up_at IS NULL`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'order_note',
        constraint: 'order_note_key_key',
        columns: ['key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'order_note_email',
        constraint: 'order_note_email_note_id_key',
        columns: ['note_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_address',
        index: 'order_address_customer_17273133',
        expression: sql`lower(email)`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_note',
        index: 'order_note_order_id_id_idx_d7a86180',
        columns: ['order_id', { name: 'id', direction: 'desc' }],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_note',
        foreignKey: {
          name: 'order_note_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'order', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_note_email',
        foreignKey: {
          name: 'order_note_email_note_id_fkey',
          columns: ['note_id'],
          references: { schema: 'public', table: 'order_note', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
