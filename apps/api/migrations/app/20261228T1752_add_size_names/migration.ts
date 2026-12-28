#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/8d3f33793bcc2564bf2282164155c5273b9f095d58545aed1ea122e03e96af47/contract';
import endContract from '../../snapshots/8d3f33793bcc2564bf2282164155c5273b9f095d58545aed1ea122e03e96af47/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ad9522757b9440220bc876b99810af3817370bf4eec3b92fe7ab44a8aef25644/contract';
import startContract from '../../snapshots/ad9522757b9440220bc876b99810af3817370bf4eec3b92fe7ab44a8aef25644/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'size_text',
        columns: [
          col('language', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('size_id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['size_id', 'language'])],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'size_text',
        foreignKey: {
          name: 'size_text_size_id_fkey',
          columns: ['size_id'],
          references: { schema: 'public', table: 'size', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
