#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/627ea45a8fa45e6bb7c5d8381356736d0cad7687cddfaa20b85b308d7def69f6/contract';
import endContract from '../../snapshots/627ea45a8fa45e6bb7c5d8381356736d0cad7687cddfaa20b85b308d7def69f6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e397fb2c5ae69b7f3b146a130c399eee0b5dd431113528a7fd732e5aa6fb9f6d/contract';
import startContract from '../../snapshots/e397fb2c5ae69b7f3b146a130c399eee0b5dd431113528a7fd732e5aa6fb9f6d/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'bag',
        column: col('checkout_ends', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
