# 0005. Data access: Prisma, version chosen by four tests

- **State:** Proposed (decided in step 1)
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
4. an id that the database makes with `uuidv7()` (0022): the code gets it back for a row it wrote, and a row is
   written with its children in one transaction, each child with the id that came back for its parent.

All four pass: we start on 8. One fails: the same test runs on the newest 7. When it passes there, we use 7, which
gets fixes until 22 June 2028. When it fails there too, the version is not the cause, and step 1 stops for a new
decision.

## Other options, and why not

- **Decide today without the tests:** Prisma 8 is two days old and one independent test reported slower everyday queries and missing features (unverified). A wrong pick costs a rewrite of the data layer.
- **Drizzle:** its 1.0 is still in beta.

## What follows

Nothing of Prisma is installed yet. Its makers write skills for agents. Those of the chosen version are read whole and
copied in, never fetched by a command of theirs ([decision 0021](0021-makers-skills.md));
[the list](../reference/agent-skills.md) names them.
