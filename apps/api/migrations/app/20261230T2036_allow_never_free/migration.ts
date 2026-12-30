#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/55fefb151b8b7e5c2d9ac70f61e2837d49c017f08f0ad68d669d295cb28382b4/contract';
import endContract from '../../snapshots/55fefb151b8b7e5c2d9ac70f61e2837d49c017f08f0ad68d669d295cb28382b4/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c945f091b9e0a7393f792f9811dfa48035d0404d2e2f02ff66d70ba2f0c58c65/contract';
import startContract from '../../snapshots/c945f091b9e0a7393f792f9811dfa48035d0404d2e2f02ff66d70ba2f0c58c65/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [this.dropNotNull({ schema: 'public', table: 'country_rule', column: 'free_from' })];
  }
}

MigrationCLI.run(import.meta.url, M);
