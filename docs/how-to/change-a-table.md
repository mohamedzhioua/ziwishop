# Change a table

The tables stand in the schema file, `apps/api/src/database/contract.prisma`. Prisma writes two files beside it, and each
change goes to a database as a migration in `apps/api/migrations/`. All of it is committed. Nobody edits what Prisma wrote,
but for a step that fills in values (step 5).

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
   node scripts/prisma.mjs migration plan --name add_stock --from 20261228T1059_price_index_by_currency
   ```

5. **Read the SQL it prints.** From the first version that the server runs, it may only add
   ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md)). A new column may be empty or has a default: into a required one
   without a default Prisma writes `''`, `0` or `false` and does not ask. SQL that deletes or rewrites data is ask first.
   Where one index takes the place of another, the new one is made first: without any, nobody can read the table meanwhile.

   When the rows that exist need a value of their own, write a `dataTransform` into the new `migration.ts`, as
   `20261227T2056_show_and_hide` has it. Then run that file, `node migrations/app/<its folder>/migration.ts`: it writes its
   `ops.json` again.

6. Apply it to the database of this laptop: `pnpm --filter @ziwishop/api run database:migrate`.
   Another database is named with `--db <its address>`. The tool does not look at `DATABASE_URL`: without `--db` it writes here.
7. Write the tests, run `pnpm verify`, and commit the schema file, its two files and the migration together.

## What the check says

| The test prints                  | It means                                   | Do                                              |
| -------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| `contract.json is old`           | The schema file changed, its files did not | Step 3                                          |
| `Stored hash ... does not match` | Somebody changed a migration by hand       | Take the file back from git, or plan it again   |
| `MIGRATION.PATH_UNREACHABLE`     | The schema file has no migration yet       | Step 4                                          |
| `database tests: NOT RUN`        | No PostgreSQL answers                      | Start it, line above. On GitHub this is a fault |
