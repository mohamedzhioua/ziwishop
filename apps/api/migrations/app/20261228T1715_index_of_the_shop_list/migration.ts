#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/131470a457a7d673a36cb9c68392089eab735621483125b7208effa64b243fb5/contract';
import startContract from '../../snapshots/131470a457a7d673a36cb9c68392089eab735621483125b7208effa64b243fb5/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ad9522757b9440220bc876b99810af3817370bf4eec3b92fe7ab44a8aef25644/contract';
import endContract from '../../snapshots/ad9522757b9440220bc876b99810af3817370bf4eec3b92fe7ab44a8aef25644/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'product',
        index: 'product_first_shown_at_id_idx_6b8b292d',
        columns: [
          { name: 'first_shown_at', direction: 'desc' },
          { name: 'id', direction: 'desc' },
        ],
        extras: { where: sql`is_shown` },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
