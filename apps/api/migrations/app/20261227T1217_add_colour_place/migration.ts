#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/55e304e035a45bc577865db7e7d69121277ebb664bc9073e5181b2ee108a4479/contract';
import startContract from '../../snapshots/55e304e035a45bc577865db7e7d69121277ebb664bc9073e5181b2ee108a4479/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/5c8d6382b4692221ae37fb3c237d925c3667fcddb0c672b083d6cba3245b3e63/contract';
import endContract from '../../snapshots/5c8d6382b4692221ae37fb3c237d925c3667fcddb0c672b083d6cba3245b3e63/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'colour',
        column: col('place', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.dropNotNull({ schema: 'public', table: 'colour', column: 'address' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
