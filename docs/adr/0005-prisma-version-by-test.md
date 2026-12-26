# 0005. Data access: Prisma, version chosen by four tests

- **State:** Accepted: version 8, by the four tests of 2026-12-26
- **Date:** 2026-12-24
- **Rests on:** `research/03-architecture-and-build.md`, "The Prisma decision"

## Context

Prisma is the tool between our code and the database, and its makers had just published a new major version, 8. The
reports on its speed disagree, and we could not find out whether the tool for background work goes with it
(`research/03-architecture-and-build.md`, "Could not verify"). Nothing was stored yet: the database comes with step 1
(`work/ROADMAP.md`).

## Decision

Prisma for everyday reads and writes, with hand-written SQL for the stock update. Which major version is decided
in step 1 by four tests on the newest Prisma 8 that is a day old (8.0.1 came to npm on 2026-12-22):

1. the conditional stock update inside a transaction;
2. a migration that carries data;
3. a pg-boss job created in the same transaction as an order;
4. an id that the database makes with `uuidv7()` (0022): the code gets it back for a row it wrote, and a row is written with its children in one transaction, each child with the id that came back for its parent.

All four pass: we start on 8. One fails: the same test runs on the newest 7. When it passes there, we use 7, which gets fixes until 22 June 2028. When it fails there too, the version is not the cause, and step 1 stops for a new decision.

## Other options, and why not

- **Decide today without the tests:** Prisma 8 is two days old and one independent test reported slower everyday queries and missing features (unverified). A wrong pick costs a rewrite of the data layer.
- **Drizzle:** its 1.0 is still in beta.

## What follows

**All four passed on 2026-12-26, so we start on 8.** On PostgreSQL 18.7, with `@prisma/orm-postgres` and `prisma` 8.0.1, `pg` 8.23.1 and pg-boss 12.43.0. The command was `bash four.sh` in a scratch folder, from an empty database. It printed:

1. `✔ 1. fifty buyers want five pieces: five get one, inside transactions`, and `✔ 1b. when the order fails, the promise is undone with it`.
2. `PASS 2. a migration carried 1000 rows into a new column and into a new table`. One that left rows behind failed, and changed nothing.
3. `✔ 3. an order and its job are written together`, `✔ 3b. when the order is undone, there is no job`, `✔ 3c. when the job is refused, there is no order`. pg-boss brings a helper for Prisma, but only for 7. Ours has eight lines.
4. `✔ 4. the database makes the id, the code gets it back, and each child has the id of its parent`.

The schema file, the two files that Prisma writes from it and the migrations are committed. A later move from 7 to 8 would have been a second writing of all that reads or writes the database. [The list](../reference/agent-skills.md) names the makers' skill.
