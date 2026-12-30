#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/4eb640dc16e7ab1cb38007646a1bdd5352cf867fa82a6f5d307ddda908231bd6/contract';
import endContract from '../../snapshots/4eb640dc16e7ab1cb38007646a1bdd5352cf867fa82a6f5d307ddda908231bd6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ef14f6fc5988b755237c509b88ae464b6570d12ba1b1f2b0646b4f2426050acd/contract';
import startContract from '../../snapshots/ef14f6fc5988b755237c509b88ae464b6570d12ba1b1f2b0646b4f2426050acd/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

// It only builds the statement below, and opens no connection.
const { raw } = postgres({ contract: contractFromJson<End>(endContract) });

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'bar',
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
        table: 'bar_text',
        columns: [
          col('bar_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('country', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('text', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['bar_id', 'country', 'language'])],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'bar_text',
        foreignKey: {
          name: 'bar_text_bar_id_fkey',
          columns: ['bar_id'],
          references: { schema: 'public', table: 'bar', columns: ['id'] },
        },
      }),
      // Added by hand, the only step here that is: the one row of the bar, without a text. It is SQL because the builder has no
      // question for a row that is not there.
      this.dataTransform(this.endContract, 'the-one-row-of-the-bar', {
        check: () =>
          raw.sql`SELECT 1 AS missing WHERE NOT EXISTS (SELECT 1 FROM bar)`.returnsRow({ missing: 'pg/int4@1' }),
        run: () => raw.sql`INSERT INTO bar DEFAULT VALUES`.affectedCount(),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
