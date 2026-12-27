#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/55e304e035a45bc577865db7e7d69121277ebb664bc9073e5181b2ee108a4479/contract';
import endContract from '../../snapshots/55e304e035a45bc577865db7e7d69121277ebb664bc9073e5181b2ee108a4479/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f82c78402c3025dc46e022acd399f149ac0f004d423e1db491e9d694082a29b5/contract';
import startContract from '../../snapshots/f82c78402c3025dc46e022acd399f149ac0f004d423e1db491e9d694082a29b5/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('version', 'int4', {
          notNull: true,
          default: lit(1),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
