# Change a table

The tables stand in the schema file, `apps/api/src/database/contract.prisma`. Prisma writes two files beside it, and each
change goes to a database as a migration in `apps/api/migrations/`. All of it is committed. Nobody edits what Prisma wrote,
but for a step that writes rows (step 6).

The database must run: `docker compose up --detach --wait`.

1. Read what [the data page](../architecture/data-model.md) says about the table, and which module owns it.
2. Change the schema file. Names in the database are lower case with `_`: `@map("product_id")`, `@@map("product_text")`.
3. Write the two files again:

   ```sh
   pnpm --filter @ziwishop/api run schema:write
   ```

4. Plan the migration, in the folder `apps/api`. `--from` is the folder of the newest migration. Without it Prisma starts from an
   empty database, or refuses:

   ```sh
   node scripts/prisma.mjs migration plan --name add_low_level --from 20261228T1715_index_of_the_shop_list
   ```

5. **Read the SQL it prints.** From the first version that the server runs, it may only add
   ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md)). A new column may be empty or has a default: into a required one
   without a default Prisma writes `''`, `0` or `false` and does not ask. SQL that deletes or rewrites data is ask first.
   Where one index takes the place of another, the new one is made first: without any, nobody can read the table meanwhile.
6. **Do the rows that are there already need something?** A value of their own, as in `20261227T2056_show_and_hide`, or a row
   in the new table for each of them, such as a stock line for each variant, as in `20261228T1217_add_stock`. Then the
   migration writes it. Add one step to the end of the new `migration.ts`, a `dataTransform`: `run` writes, and `check` finds
   what is missing. It is SQL only where Prisma's builder cannot say it, and the reason stands beside it. Then the file writes
   the others in its folder again:

   ```sh
   node migrations/app/20261228T1217_add_stock/migration.ts
   node scripts/prisma.mjs migration check
   ```

7. Apply it to the database of this laptop: `pnpm --filter @ziwishop/api run database:migrate`.
   Another database is named with `--db <its address>`. The tool does not look at `DATABASE_URL`: without `--db` it writes here.
8. Write the tests, for step 6 one that has rows before the migration comes (`test/stock-migration.test.ts`). Run
   `pnpm verify`, and commit the schema file, its two files and the migration together.

## What the check says

| The test prints                  | It means                                   | Do                                              |
| -------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| `contract.json is old`           | The schema file changed, its files did not | Step 3                                          |
| `Stored hash ... does not match` | Somebody changed a migration by hand       | Take it back from git, plan it again, or step 6 |
| `MIGRATION.PATH_UNREACHABLE`     | The schema file has no migration yet       | Step 4                                          |
| `database tests: NOT RUN`        | No PostgreSQL answers                      | Start it, line above. On GitHub this is a fault |
