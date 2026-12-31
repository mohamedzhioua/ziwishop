# 0037. Many shops in one database

- **State:** Accepted, with [plan 12](../../work/plans/active/12-many-shops.md). Its first slice tests the two open points
- **Date:** 2026-12-31
- **Rests on:** needs R9, S24, D24 and D25; [owner decision 0011](../client-decisions/0011-many-shops.md); decisions 0004, 0022,
  0025, 0027 and 0032

## Context

The owner wants one program for many shops. They share the code, the database and, for now, the address. One forgotten
condition in one question is enough to show one shop the buyers of another.

## Decision

- **One database, one set of tables, and the shop in each row.** Each unique rule counts within a shop. Each link between two
  tables carries the shop too, because PostgreSQL checks links and unique rules without looking at the rule below.
- **PostgreSQL guards the rows itself** (row-level security). The rule stands in the contract of Prisma beside its table, and
  is on for the owner of the table as well. When no shop is set, no row is there.
- **The API connects with a user that owns no table** and has no right to pass over the rule. Only migrations use the owner.
- **The shop is set for one transaction and ends with it,** so no connection carries it to the next question. A new row takes
  its shop from there. Whether each question gets such a transaction, or the connection is prepared when it is handed out, is
  what the first trial measures.
- **The shop stands first in each address,** of the pages, of the admin and of the API. Nothing guesses it, and there is none
  by default. A job of the list of work names its shop.

## Other options, and why not

- **A database or a schema for each shop:** the best wall, but each migration, backup and pool comes once for each shop.
- **Only a condition in our code:** one forgotten place shows the buyers of another shop, and no check finds it.
- **An address for each shop:** the browser would keep the shops apart by itself. The owner keeps one address for now, so
  cookies and memories of the browser carry the name of the shop.

## What follows

- A table without a shop turns a test red. A question that goes past `database.ts` gets no rows.
- Kept pages, pictures, logs, cookies and the list of work lie outside the rule. Each has its own test in plan 12.

## Sources

Read on 2026-12-31: [row security in PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-rowsecurity.html). The installed `@prisma/orm-postgres` 8.0.1 writes such rules (`@@rls`, `policy_all`); this was read in its code and not tried.
