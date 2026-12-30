#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/627ea45a8fa45e6bb7c5d8381356736d0cad7687cddfaa20b85b308d7def69f6/contract';
import startContract from '../../snapshots/627ea45a8fa45e6bb7c5d8381356736d0cad7687cddfaa20b85b308d7def69f6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b864e9b42e0d6142edcb3e3131385cf1ad63c0c8c62c727c5a33d1214ab3df8d/contract';
import endContract from '../../snapshots/b864e9b42e0d6142edcb3e3131385cf1ad63c0c8c62c727c5a33d1214ab3df8d/contract.json' with { type: 'json' };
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

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'order',
        columns: [
          col('cancelled_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('confirmed_at', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('currency', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('delivery_state', 'text', {
            notNull: true,
            default: lit('not-sent'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('fingerprint', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('key', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('needs_call', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('number', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ordered_at', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('payment_state', 'text', {
            notNull: true,
            default: lit('waiting'),
            codecRef: { codecId: 'pg/text@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('order_currency_c6d8a335', sql`currency ~ '^[A-Z]{3}$'`),
          checkExpression(
            'order_delivery_state_check_e3f48ffb',
            sql`"delivery_state" IN ('not-sent')`,
          ),
          checkExpression(
            'order_payment_state_check_4898abf9',
            sql`"payment_state" IN ('waiting', 'paid')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'order_history',
        columns: [
          col('event', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('moment', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('order_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('who', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'order_history_event_check_8ad98d91',
            sql`"event" IN ('ordered', 'confirmed', 'paid', 'not-paid', 'cancelled')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'order_line',
        columns: [
          col('colour', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('discount', 'int8', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/int8number@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('order_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('pieces', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('place', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('price', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('size', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('staff_colour', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('staff_name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('staff_size', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tax', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('tax_rate', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('variant_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['order_id', 'variant_id']),
          checkExpression('order_line_pieces_1155615f', sql`pieces > 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'payment',
        columns: [
          col('amount', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8number@1' } }),
          col('currency', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('order_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('state', 'text', {
            notNull: true,
            default: lit('waiting'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('way', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('payment_currency_c6d8a335', sql`currency ~ '^[A-Z]{3}$'`),
          checkExpression('payment_state_check_f6f31b02', sql`"state" IN ('waiting', 'paid')`),
          checkExpression('payment_way_check_b7a6ab72', sql`"way" IN ('cash')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'order',
        constraint: 'order_key_key',
        columns: ['key'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'order',
        constraint: 'order_number_key',
        columns: ['number'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_history',
        index: 'order_history_order_id_id_idx_d7a86180',
        columns: ['order_id', { name: 'id', direction: 'desc' }],
      }),
      this.createIndex({
        schema: 'public',
        table: 'order_line',
        index: 'order_line_variant_id_idx_4a7fac73',
        columns: ['variant_id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'payment',
        index: 'payment_order_id_idx_39ad19ad',
        columns: ['order_id'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_history',
        foreignKey: {
          name: 'order_history_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'order', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_line',
        foreignKey: {
          name: 'order_line_variant_id_fkey',
          columns: ['variant_id'],
          references: { schema: 'public', table: 'variant', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'order_line',
        foreignKey: {
          name: 'order_line_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'order', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'payment',
        foreignKey: {
          name: 'payment_order_id_fkey',
          columns: ['order_id'],
          references: { schema: 'public', table: 'order', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
