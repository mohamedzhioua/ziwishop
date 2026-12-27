#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/5c8d6382b4692221ae37fb3c237d925c3667fcddb0c672b083d6cba3245b3e63/contract';
import startContract from '../../snapshots/5c8d6382b4692221ae37fb3c237d925c3667fcddb0c672b083d6cba3245b3e63/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cdad71fe860d5bfb1d305381935fb3d557ca0f00ad82965bda8fcc85f33c9db9/contract';
import endContract from '../../snapshots/cdad71fe860d5bfb1d305381935fb3d557ca0f00ad82965bda8fcc85f33c9db9/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'size',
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
