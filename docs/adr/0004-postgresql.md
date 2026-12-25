# 0004. The database: PostgreSQL

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the concept page ("The memory: PostgreSQL. Strict about stock and money."); rules R2 and R3 in `requirements.md`

## Context

Stock has to be counted for each size, colour and place, and when fifty buyers want the same five pieces at once, five
are sold and no more (R2, R3). Medusa, Vendure and Saleor, three ready shop engines, all keep their data in an SQL
database, that is in tables (`research/03-architecture-and-build.md`, "Finding first", point 7). In tests of clothing
sites nine people in ten never used the search (`research/01-storefront-offer.md`, section 2).

## Decision

PostgreSQL 18 (the newest 18 release on the day the database is set up). Version 19 came out on 2026-11-19; we
take it after its first fix releases. Search also starts in PostgreSQL, behind an interface.

## Other options, and why not

- **MongoDB:** the old project used it. Orders, stock and money need rows that change together or not at all, and a conditional update that the database itself guarantees.
- **A separate search engine from day one:** a second system before it is needed. Meilisearch or Typesense can come later behind the same interface.

## What follows

Not built yet: the database arrives in step 1 (`work/plans/active/`). It needs a running PostgreSQL on the
builder's machine (Docker Desktop is installed there but was not running on 2026-12-24).
