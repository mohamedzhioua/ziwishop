# 0005. Data access: Prisma, version chosen by three tests

- **State:** Proposed (decided in step 1)
- **Date:** 2026-12-24
- **Rests on:** `research/03-architecture-and-build.md`, "The Prisma decision"

## Decision

Prisma for everyday reads and writes, with hand-written SQL for the stock update. Which major version is decided
in step 1 by three tests on Prisma 8.0.1 (on npm since 2026-12-22):

1. the conditional stock update inside a transaction;
2. a migration that carries data;
3. a pg-boss job created in the same transaction as an order.

All three pass: we start on 8. One fails: we use 7.10.1, which is supported for 18 more months.

## Other options, and why not

- **Decide today without the tests:** Prisma 8 is two days old and one independent test reported slower everyday queries and missing features (unverified). A wrong pick costs a rewrite of the data layer.
- **Drizzle:** its 1.0 is still in beta.

## What follows

Nothing of Prisma is installed yet. Prisma 8 ships its own agent skills inside its packages; Prisma 7's are added
with `npx skills add prisma/skills` (`reference/agent-material.md`).
