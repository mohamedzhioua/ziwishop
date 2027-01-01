# 0037. Many shops in one database

- **State:** Accepted, with [plan 12](../../work/plans/active/12-many-shops.md). Both trials of its first slice said yes (2027-01-01)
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
- **The pool sets the shop when it hands a connection out, and takes it off when it comes back.** Both are sent ahead, and when
  one fails, the connection is cut. A new row takes its shop from there.
- **The shop stands first in each address,** of the pages, of the admin and of the API. Nothing guesses it, and there is none
  by default. A page is kept for one shop only, in `app/[shop]/[locale]`. A job of the list of work names its shop.

## Other options, and why not

- **A database or a schema for each shop:** the best wall, but each migration, backup and pool comes once for each shop.
- **A transaction for each question:** safe too, but a product page took 36 ms longer in the middle, this way 1 ms.
- **Only a condition in our code:** one forgotten place shows the buyers of another shop, and no check finds it.
- **An address for each shop:** the owner keeps one for now, so cookies and memories of the browser carry the shop's name.

## What follows

- A table without a shop turns a test red. A question that goes past `database.ts` gets no rows.
- Kept pages, pictures, logs, cookies and the list of work lie outside the rule. Each has its own test in plan 12.
- No program that shares connections between transactions may stand before PostgreSQL. A backup needs a user past the rule.

## Sources

[Row security in PostgreSQL 18](https://www.postgresql.org/docs/18/ddl-rowsecurity.html). Tried with Prisma 8.0.1 and `pg` 8.23.1: 300,000 questions, 50 at once, with errors and cut connections, and no row of another shop.
