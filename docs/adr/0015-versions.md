# 0015. Versions: newest stable, a day old, exact

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the owner's standing rule for every new project: the newest stable versions, checked on the day

## Context

Some of the packages for the first install, on 2026-12-24, were very new: NestJS 12.7.6 was two days old, and a release
of Vite came out on that very day ([plan 00](../../work/plans/done/00-foundation.md);
`research/03-architecture-and-build.md`, "Version table"). Others did not fit together yet: TypeScript 7.1 was out, and
the tools around NestJS still needed 6 (same report, "The TypeScript decision"). Faults that come in with somebody
else's package stand third on OWASP's list of the ten biggest risks for web programs (same report, C9).

## Decision

Every package is the newest stable release that is at least one day old on the day it is added, written as an
exact version (no `^`, no `~`), with one lockfile. pnpm refuses a release younger than a day, refuses an install
whose peer or Node ranges are not met, and runs no package's build script unless it is named with a reason
(`pnpm-workspace.yaml`). Adding or updating a package is "ask first".

The numbers of 2026-12-24 and every case where the newest was not taken are in
[reference/docs-sources.md](../reference/docs-sources.md).

## Other options, and why not

- **Ranges (`^`):** an install next month could bring code nobody looked at.
- **A fixed list of versions kept somewhere:** it grows old; the day's registry is the source.

## What follows

Four facts of 2026-12-24 that a later update should look at again: TypeScript 6.0.3 (not 7.1.2); Node 24.15.0 as
installed on the builder's machine (Node 26 exists); no `eslint-config-next` (0006); `@hey-api/openapi-ts` in place
of `openapi-typescript` (0008).

A known hole is a reason to update at once. On 2026-12-25 pnpm itself went from the 12.8.1 of the builder's machine to
12.30.1 for that reason; `pnpm run audit:prod` had named it.
