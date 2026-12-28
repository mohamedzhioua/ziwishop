#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/6ea1d28c2c2f206eb102ce281320c92975b4044e00cb2a57d5c3c6bb2106b33a/contract';
import endContract from '../../snapshots/6ea1d28c2c2f206eb102ce281320c92975b4044e00cb2a57d5c3c6bb2106b33a/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d0720c2582856c2bfa4ffa31ee9876adfd306fb9b8b6dffbb47b7eca695f3824/contract';
import startContract from '../../snapshots/d0720c2582856c2bfa4ffa31ee9876adfd306fb9b8b6dffbb47b7eca695f3824/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropIndex({
        schema: 'public',
        table: 'price',
        index: 'price_variant_id_holds_from_id_idx_4ac23a92',
      }),
      this.createIndex({
        schema: 'public',
        table: 'price',
        index: 'price_variant_id_currency_holds_from_id_idx_d51f4862',
        columns: [
          'variant_id',
          'currency',
          { name: 'holds_from', direction: 'desc' },
          { name: 'id', direction: 'desc' },
        ],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
