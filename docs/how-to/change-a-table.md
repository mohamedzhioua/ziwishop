# Change a table

The tables stand in the schema file, `apps/api/src/database/contract.prisma`. Prisma writes two files beside it, and each
change goes to a database as a migration in `apps/api/migrations/`. All of it is committed. Nobody edits what Prisma wrote,
but for a step that writes rows (step 6).

The database must run: `docker compose up --detach --wait`.

1. Read what [the data page](../architecture/data-model.md) says about the table, and which module owns it.
2. Change the schema file. Names in the database are lower case with `_`: `@map("product_id")`, `@@map("product_text")`.
   **A new table belongs to a shop,** or `test/acceptance/R9-every-table.test.ts` turns red and names it. Copy the lines from a
   table beside it: `shopId` with its default and its link `shop`, `@@rls`, and its `policy_all` at the end of the file. The shop
   stands first in each `@@unique`, in each `@@index`, in an `@@id` of several columns, and in each link, with its partner:
   `fields: [shopId, productId], references: [shopId, id]`. A table that others point to has `@@unique([shopId, id])`.
   No index over a function such as `lower(email)`: beside the rule PostgreSQL does not use it. Keep the value in a column, as
   `customer` of `OrderAddress`.

3. Write the two files again:

   ```sh
   pnpm --filter @ziwishop/api run schema:write
   ```

4. Plan the migration, in the folder `apps/api`. `--from` is the folder of the newest migration. Without it Prisma starts from an
   empty database, or refuses:

   ```sh
   node scripts/prisma.mjs migration plan --name add_low_level --from 20261228T1752_add_size_names
   ```

   **Prisma cannot say `FORCE`.** For a new table, add it to the end of the new `migration.ts`, as `20270101T1223_many_shops` does:
   `ALTER TABLE ... FORCE ROW LEVEL SECURITY`. Then write the other files of the folder again, as in step 6.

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

   A step that writes rows says their shop: the `shop_id` of the row that they belong to. It does so for every shop, and sees
   them all only when the owner of the tables is a superuser, as `ziwi` is here. Any other owner sets `app.shop` for one shop
   after the other.

   This step runs once. Until the new version has started, the one before still makes rows without a partner. So from
   the first version that the server runs, the new code bears a missing row, or the rows are filled in again after its start.

7. Apply it to the database of this laptop: `pnpm --filter @ziwishop/api run database:migrate`. Another database is named
   with `--db <its address>`, or with `MIGRATE_DATABASE_URL`: the address of the owner of the tables. It then brings the tables
   of pg-boss as well, which stand in the schema `pgboss`, and gives the user of the API its rights anew, so a new table needs
   no step for that. That user is the one of `--app`, else of `DATABASE_URL`, and is made when it is missing.

   All of our migrations that wait are one transaction, behind a lock: an error undoes all of them, so repair the cause and run
   it again. There is no way down. Going back means starting the version before, which still runs because a migration only adds
   ([decision 0026](../adr/0026-releases-and-tags.md)). Behind `20270101T1223_many_shops` there is no way back: version 0.4.0
   knows no shop, and writes nothing into these tables.

8. Write the tests, for step 6 one that has rows before the migration comes (`test/stock-migration.test.ts`). Run
   `pnpm verify`, and commit the schema file, its two files and the migration together.

## A new version of pg-boss

The list of work keeps its tables in the schema `pgboss` ([decision 0035](../adr/0035-the-list-of-work.md)). They are not in the
schema file, Prisma leaves them alone, and nobody writes a migration for them: the package brings its own.

1. Read its notes, from our version to the new one: <https://github.com/timgit/pg-boss/releases>. Look for a change of the
   tables ("schema version"), and for one that takes a lock for long.
2. Set the new version in `apps/api/package.json`, and run `database:migrate`. It says from which version to which it went.
3. Run `test/migrations.test.ts` and `test/work.test.ts` of the API.
4. The API may not change these tables, as their owner may. pg-boss can build an index later, while it works (`bam`): look in
   the notes whether the new version does, for the API cannot do it. It also rebuilds a swollen index only when its user owns
   that, and only warns otherwise. So on a server the owner does it (plan 07).
5. On the server, `database:migrate` comes before the start of the new version, as for our own tables. An API whose tables are
   older than its package does no job, says so once in its log, and tries again until they are there.

## What the check says

| The test prints                  | It means                                   | Do                                              |
| -------------------------------- | ------------------------------------------ | ----------------------------------------------- |
| `contract.json is old`           | The schema file changed, its files did not | Step 3                                          |
| `Stored hash ... does not match` | Somebody changed a migration by hand       | Take it back from git, plan it again, or step 6 |
| `MIGRATION.PATH_UNREACHABLE`     | The schema file has no migration yet       | Step 4                                          |
| `database tests: NOT RUN`        | No PostgreSQL answers                      | Start it, line above. On GitHub this is a fault |
