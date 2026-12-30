#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/48ee880c28b292e5b6e583733f68b1d16051f0721db38412e97b8eb81dcceadc/contract';
import endContract from '../../snapshots/48ee880c28b292e5b6e583733f68b1d16051f0721db38412e97b8eb81dcceadc/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b864e9b42e0d6142edcb3e3131385cf1ad63c0c8c62c727c5a33d1214ab3df8d/contract';
import startContract from '../../snapshots/b864e9b42e0d6142edcb3e3131385cf1ad63c0c8c62c727c5a33d1214ab3df8d/contract.json' with { type: 'json' };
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
      this.dropCheckConstraint({
        schema: 'public',
        table: 'order_history',
        constraint: 'order_history_event_check_8ad98d91',
      }),
      this.createTable({
        schema: 'public',
        table: 'country_rule',
        columns: [
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('currency', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('delivery', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('free_from', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', {
            notNull: true,
            default: fn(sql`uuidv7()`),
            codecRef: { codecId: 'pg/uuid@1' },
          }),
          col('return_days', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('return_fee', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('version', 'int4', {
            notNull: true,
            default: lit(1),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('country_rule_currency_c6d8a335', sql`currency ~ '^[A-Z]{3}$'`),
          checkExpression(
            'country_rule_numbers_9d58b0ca',
            sql`delivery >= 0 AND free_from >= 0 AND return_days > 0 AND return_fee >= 0`,
          ),
        ],
      }),
      this.addColumn({
        schema: 'public',
        table: 'order',
        column: col('cancel_reason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'order',
        column: col('delivery', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'order',
        column: col('delivery_tax', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'order',
        column: col('return_days', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'order',
        column: col('return_fee', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'country_rule',
        constraint: 'country_rule_country_key',
        columns: ['country'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'order',
        constraint: 'order_cancel_reason_check_41a1c172',
        expression: sql`"cancel_reason" IN ('not-confirmed', 'buyer-asked', 'no-piece', 'other')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'order_history',
        constraint: 'order_history_event_check_a8753be8',
        expression: sql`"event" IN ('ordered', 'confirmed', 'paid', 'not-paid', 'cancelled', 'mail-sent', 'mail-given-up')`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
