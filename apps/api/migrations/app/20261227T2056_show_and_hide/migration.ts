#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/cdad71fe860d5bfb1d305381935fb3d557ca0f00ad82965bda8fcc85f33c9db9/contract';
import startContract from '../../snapshots/cdad71fe860d5bfb1d305381935fb3d557ca0f00ad82965bda8fcc85f33c9db9/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e2fe7133ada9232ece846c48a4c439a684110d7ea8b5a0f7d476941e50351831/contract';
import endContract from '../../snapshots/e2fe7133ada9232ece846c48a4c439a684110d7ea8b5a0f7d476941e50351831/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

// It only builds the two statements below, and opens no connection.
const { sql: db } = postgres({ contract: contractFromJson<End>(endContract) });

/** The colours that have an address: until this migration the shop shows them, and no others. */
const colourInShop = () =>
  db.public.colour.select('product_id').where((colour, fns) => fns.ne(colour.address, null));

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('first_shown_at', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'product',
        column: col('is_shown', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'variant',
        column: col('for_sale', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      // Written by hand. The shop stays as it is: what it shows today is shown afterwards. Nobody kept the day on which it was
      // shown first, so all of them get the day of this migration.
      this.dataTransform(this.endContract, 'show-what-the-shop-shows-today', {
        check: () =>
          db.public.product
            .select('id')
            .where((product, fns) => fns.and(fns.eq(product.first_shown_at, null), fns.in(product.id, colourInShop())))
            .limit(1),
        run: () =>
          db.public.product
            .update({ is_shown: true, first_shown_at: new Date('2026-12-27T00:00:00Z') })
            .where((product, fns) => fns.and(fns.eq(product.first_shown_at, null), fns.in(product.id, colourInShop()))),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
