# 0035. How the list of work is set up

- **State:** Proposed. Plan 03 rests on it, and the owner's yes to that plan accepts it
- **Date:** 2026-12-30
- **Rests on:** decisions 0005, 0011 and 0022; the pages of pg-boss, read on 2026-12-30: <https://pgboss.io/install>,
  <https://pgboss.io/api/constructor>, <https://pgboss.io/api/adapters>, <https://pgboss.io/api/jobs>

## Context

Decision 0011 chose pg-boss. Open was how it goes with Prisma 8, who makes its tables, and what one of its jobs holds. Its
makers say: a job can be written through any object that has a function `executeSql(text, values)`, so also inside our own
transaction. The helper that they bring for Prisma is for Prisma 7 and its adapter for `pg`. Unless told otherwise,
pg-boss makes and changes its tables when it starts.

## Decision

- **Our own small adapter gives it our open transaction.** It passed test 3 of decision 0005, with Prisma 8.0.1.
- **Its tables stand apart,** in a schema of PostgreSQL named `pgboss`. Prisma neither knows nor changes them.
- **They are made and changed by a step of its own,** together with ours: `database:migrate` runs the tool of pg-boss after
  the one of Prisma. The API starts it with `migrate: false`, so a start of the API never changes a table.
- **`src/main.ts` starts the list of work, not `createApp`.** Without a database the API still starts, and tries again.
- **A job holds ids and nothing else.** pg-boss keeps a finished job for 7 days and one that waits for 14. No name and no
  address of a person may lie there. It keeps the error of a failed job too, so ours end with a code and nothing else.
- **A job may run twice,** when the program stops at the wrong moment. So each one first looks whether its work is still to do.
- **One job each minute frees what ran out,** in place of one job for each checkout. After a stop it catches up by itself.

## Other options, and why not

- **pg-boss makes its tables at the start:** the easy way. Then two things change tables, one of them unseen, and the API
  needs the right to do so on the server.
- **Its connection through Prisma:** its makers say that this fails while it looks after its own tables. It gets a small
  pool of its own.
- **A timer in the program, without a package:** enough for the pieces. The e-mail of an order needs a list that survives a stop.

## What follows

A new version of pg-boss can bring a change of its tables: read its notes, and run `database:migrate` before the new version
starts. The tests get these tables in the database that they copy. Plan 07 gives the API a user that may not change tables.
